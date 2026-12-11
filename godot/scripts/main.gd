extends Node3D
## Game manager: builds each level, runs the phase timers, handles pickups,
## the exit door, the entities and the ending.
##
## Rules mirrored from the web version:
##   - a run is 10 levels
##   - 10 pickups per level (9 loot + 1 key)
##   - a safety phase, then a hunt phase, then the door opens
##   - after level 10 comes the boss hunt
##   - fewer than 50 pickups in the whole run means you die at the end

const WorldBuilder := preload("res://scripts/world_builder.gd")
const PlayerScript := preload("res://scripts/player.gd")
const MonsterScript := preload("res://scripts/monster.gd")
const PickupScript := preload("res://scripts/pickup.gd")
const UpdaterScript := preload("res://scripts/updater.gd")
const AudioScript := preload("res://scripts/audio_bus.gd")
const NetScript := preload("res://scripts/net.gd")

const VERSION := "0.2.0"
const LEVEL_COUNT := 10
const ITEMS_PER_LEVEL := 10
const RUN_MIN_ITEMS := 50
const BOSS_HUNT_SEC := 55.0

enum St { MENU, PLAY, DEAD, WIN }

var st: int = St.MENU
var level_index := 0
var total_items := 0
var level_items := 0
var level_key := false
var phase := "safe"
var phase_time := 0.0
var paused := false
var run_seed := 0
var death_reason := ""

var rng := RandomNumberGenerator.new()
var world: Node3D
var player: Node3D
var monsters: Array = []
var door: Area3D
var door_light: OmniLight3D

var hud: CanvasLayer
var lvl_label: Label
var phase_label: Label
var items_label: Label
var hint_label: Label
var center_label: Label
var fps_label: Label
var panel: Control
var panel_status: Label
var update_btn: Button
var updater: Node
var audio: Node
var _pending_update := {}
var credits_panel: Control
var net: Node
var remote_nodes := {}
var room_edit: LineEdit
var online_btn: Button
var online_status: Label

var _autotest := false
var _shot_path := ""
var _shot_wait := 0.0
var _shot_turn := 0
var _tf := false
var _tf_per_level := 10
var _tf_t := 0.0
var _tf_pickups_done := 0
var _online_log_t := 0.0
var _sim_t := 0.0
var _sim_i := 0

func _ready() -> void:
	rng.randomize()
	_build_environment()
	_build_hud()
	_build_menu_panel()
	_build_credits_panel()
	audio = AudioScript.new()
	audio.name = "Audio"
	add_child(audio)
	updater = UpdaterScript.new()
	updater.name = "Updater"
	updater.current_version = VERSION
	add_child(updater)
	updater.status.connect(func(t: String): panel_status.text = t)
	updater.update_found.connect(_on_update_found)
	updater.up_to_date.connect(func(): panel_status.text = "You are on the newest version.")
	updater.failed.connect(func(r: String): panel_status.text = r)
	net = NetScript.new()
	net.name = "Net"
	add_child(net)
	net.state_provider = Callable(self, "_net_state")
	net.status.connect(func(t: String): online_status.text = t)
	net.peer_joined.connect(func(_id: String): _sync_remote_nodes())
	net.peer_left.connect(func(_id: String): _sync_remote_nodes())
	_show_menu()
	var args := OS.get_cmdline_user_args()
	if args.has("--autotest") or args.has("--shot"):
		_autotest = true
		start_run()
		print("[autotest] level 1 built: grid %dx%d, monsters %d" % [world.gw, world.gh, monsters.size()])
		var cells = world.gw * world.gh
		print("[autotest] cells=%d items=%d" % [cells, get_tree().get_nodes_in_group("pickups").size()])
		print("[autotest] player at ", player.global_position)
		_dbg_ray()
	print("[autotest] textures: wall=", ResourceLoader.exists("res://assets/textures/wallpaper/color.jpg"),
		" carpet=", ResourceLoader.exists("res://assets/textures/carpet/color.jpg"))
	if args.has("--nofog"):
		for ch in get_children():
			if ch is WorldEnvironment:
				ch.environment.fog_enabled = false
		print("[autotest] fog off")
	if args.has("--flow"):
		_tf = true
		var fi := args.find("--flow")
		if fi >= 0 and fi + 1 < args.size():
			_tf_per_level = int(args[fi + 1])
		print("[flow] test-flow start, items per level = ", _tf_per_level)
	if args.has("--sim"):
		phase_time = 0.4
		print("[autotest] sim mode: hunt starts in 0.4s")
	if args.has("--updatetest"):
		updater.status.connect(func(t): print("[upd] status: ", t))
		updater.update_found.connect(func(v, u, n): print("[upd] update found: ", v, " ", u))
		updater.up_to_date.connect(func(): print("[upd] up to date"))
		updater.failed.connect(func(r): print("[upd] failed: ", r))
		updater.check_latest()
		print("[upd] check started against ", updater.API)
	if args.has("--monstershot") and monsters.size() > 0:
		var m = monsters[0]
		m.wake(world.world_to_cell(player.global_position + Vector3(0, 0, -6)), 0.0)
		m.global_position = player.global_position + Vector3(0, 0, -6)
		m.awake = false
		m.rotation.y = 0.0
		print("[monster] placed 6m ahead, facing the player as when it walks")
	if args.has("--online"):
		var oi := args.find("--online")
		if oi >= 0 and oi + 1 < args.size():
			room_edit.text = args[oi + 1]
			_on_online_pressed()
			print("[online] joining room ", args[oi + 1])
	if args.has("--devicetest"):
		print("[device] ", _device_info())
	if args.has("--panel"):
		_set_paused(true)
		if args.has("--devicetest"):
			panel_status.text = _device_info()
		print("[panel] settings panel opened")
	if args.has("--noflash") and player != null:
		player.flash.visible = false
		print("[autotest] flashlight off")
	if args.has("--top"):
		var c := Camera3D.new()
		c.fov = 70
		c.far = 300
		add_child(c)
		c.global_position = player.global_position + Vector3(0, 60, 0.1)
		c.look_at(player.global_position, Vector3(0, 0, -1))
		c.make_current()
		print("[autotest] top-down camera active")
	if args.has("--shot"):
		var i := args.find("--shot")
		if i >= 0 and i + 1 < args.size():
			_shot_path = args[i + 1]
		_shot_wait = 2.0
		var di := args.find("--shotdelay")
		if di >= 0 and di + 1 < args.size():
			_shot_wait = float(args[di + 1])

# ------------------------------------------------------------- setup ----

func _build_environment() -> void:
	var we := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.03, 0.03, 0.02)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.34, 0.30, 0.16)
	env.ambient_light_energy = 0.95
	env.fog_enabled = true
	env.fog_light_color = Color(0.42, 0.37, 0.2)
	env.fog_light_energy = 0.9
	env.fog_density = 0.022
	we.environment = env
	add_child(we)

func _label(size: int, col: Color) -> Label:
	var l := Label.new()
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	l.add_theme_constant_override("outline_size", 6)
	return l

func _build_hud() -> void:
	hud = CanvasLayer.new()
	add_child(hud)

	lvl_label = _label(20, Color(0.95, 0.9, 0.7))
	lvl_label.position = Vector2(24, 18)
	hud.add_child(lvl_label)

	phase_label = _label(20, Color(0.95, 0.9, 0.7))
	phase_label.position = Vector2(24, 48)
	hud.add_child(phase_label)

	items_label = _label(20, Color(0.8, 0.9, 1.0))
	items_label.position = Vector2(24, 78)
	hud.add_child(items_label)

	hint_label = _label(18, Color(0.85, 0.85, 0.85))
	hint_label.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	hint_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint_label.position = Vector2(0, -60)
	hud.add_child(hint_label)

	center_label = _label(30, Color(1, 1, 1))
	center_label.set_anchors_preset(Control.PRESET_FULL_RECT)
	center_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	center_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	center_label.text = ""
	hud.add_child(center_label)

	fps_label = _label(14, Color(0.6, 0.6, 0.6))
	fps_label.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	fps_label.position = Vector2(-90, 12)
	hud.add_child(fps_label)

func _build_menu_panel() -> void:
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	cc.visible = false
	hud.add_child(cc)
	panel = cc

	var pc := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.06, 0.06, 0.05, 0.94)
	style.border_color = Color(0.55, 0.5, 0.25)
	style.set_border_width_all(2)
	style.set_content_margin_all(22)
	pc.add_theme_stylebox_override("panel", style)
	cc.add_child(pc)

	var vb := VBoxContainer.new()
	vb.custom_minimum_size = Vector2(420, 0)
	vb.add_theme_constant_override("separation", 10)
	pc.add_child(vb)

	var title := _label(24, Color(0.95, 0.9, 0.65))
	title.text = "SETTINGS"
	vb.add_child(title)

	var ver := _label(18, Color(0.8, 0.8, 0.8))
	ver.text = "Version %s" % VERSION
	ver.name = "VersionLabel"
	vb.add_child(ver)

	update_btn = Button.new()
	update_btn.text = "Check for updates"
	update_btn.pressed.connect(_on_check_updates)
	vb.add_child(update_btn)

	panel_status = _label(15, Color(0.75, 0.85, 0.75))
	panel_status.text = ""
	panel_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	panel_status.custom_minimum_size = Vector2(400, 0)
	vb.add_child(panel_status)

	var resume := Button.new()
	resume.text = "Resume"
	resume.pressed.connect(func(): _set_paused(false))
	vb.add_child(resume)

	var net_title := _label(18, Color(0.8, 0.9, 1.0))
	net_title.text = "Online (same room code = same maze)"
	vb.add_child(net_title)

	room_edit = LineEdit.new()
	room_edit.placeholder_text = "room code, e.g. NANA"
	room_edit.max_length = 12
	vb.add_child(room_edit)

	online_btn = Button.new()
	online_btn.text = "Join room"
	online_btn.pressed.connect(_on_online_pressed)
	vb.add_child(online_btn)

	online_status = _label(14, Color(0.7, 0.8, 0.9))
	online_status.text = "Offline"
	online_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	online_status.custom_minimum_size = Vector2(400, 0)
	vb.add_child(online_status)

	var info := Button.new()
	info.text = "Device info"
	info.pressed.connect(func(): panel_status.text = _device_info())
	vb.add_child(info)

	var credits := Button.new()
	credits.text = "Credits"
	credits.pressed.connect(func(): _show_credits(true))
	vb.add_child(credits)

	var quit := Button.new()
	quit.text = "Quit to desktop"
	quit.pressed.connect(func(): get_tree().quit())
	vb.add_child(quit)

func _build_credits_panel() -> void:
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	cc.visible = false
	hud.add_child(cc)
	credits_panel = cc

	var pc := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.05, 0.05, 0.04, 0.97)
	style.border_color = Color(0.55, 0.5, 0.25)
	style.set_border_width_all(2)
	style.set_content_margin_all(18)
	pc.add_theme_stylebox_override("panel", style)
	cc.add_child(pc)

	var vb := VBoxContainer.new()
	pc.add_child(vb)

	var title := _label(22, Color(0.95, 0.9, 0.65))
	title.text = "CREDITS"
	vb.add_child(title)

	var rt := RichTextLabel.new()
	rt.custom_minimum_size = Vector2(760, 460)
	rt.scroll_active = true
	rt.add_theme_font_size_override("normal_font_size", 15)
	var f := FileAccess.open("res://CREDITS.txt", FileAccess.READ)
	rt.text = f.get_as_text() if f != null else "CREDITS.txt is missing."
	vb.add_child(rt)

	var close := Button.new()
	close.text = "Close"
	close.pressed.connect(func(): _show_credits(false))
	vb.add_child(close)

func _on_online_pressed() -> void:
	if net == null:
		return
	if net.is_online():
		net.leave()
		online_btn.text = "Join room"
		_clear_remote_nodes()
		return
	var code: String = room_edit.text.strip_edges()
	if code.length() < 3:
		online_status.text = "Type a room code of at least 3 characters."
		return
	net.join(code)
	online_btn.text = "Leave room"
	# same code = same maze for everyone in the room
	run_seed = abs(code.to_upper().hash()) % 1000000
	if st == St.PLAY:
		_build_level()

func _net_state() -> Dictionary:
	if player == null:
		return {"p": Vector3.ZERO, "ry": 0.0, "flash": false, "lv": level_index + 1}
	return {
		"p": player.global_position,
		"ry": player.yaw,
		"flash": player.flash_on,
		"lv": level_index + 1,
	}

func _sync_remote_nodes() -> void:
	if net == null:
		return
	for id in net.peers.keys():
		if not remote_nodes.has(id):
			remote_nodes[id] = _make_remote_avatar()
	var gone: Array = []
	for id in remote_nodes.keys():
		if not net.peers.has(id):
			gone.append(id)
	for id in gone:
		var n: Node3D = remote_nodes[id]
		if is_instance_valid(n):
			n.queue_free()
		remote_nodes.erase(id)

func _make_remote_avatar() -> Node3D:
	var root := Node3D.new()
	add_child(root)
	var body := MeshInstance3D.new()
	var cap := CapsuleMesh.new()
	cap.radius = 0.32
	cap.height = 1.6
	body.mesh = cap
	body.position = Vector3(0, 0.9, 0)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.55, 0.6, 0.7)
	mat.emission_enabled = true
	mat.emission = Color(0.2, 0.3, 0.45)
	mat.emission_energy_multiplier = 0.5
	body.material_override = mat
	root.add_child(body)
	var head := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.19
	sm.height = 0.38
	head.mesh = sm
	head.position = Vector3(0, 1.82, 0)
	head.material_override = mat
	root.add_child(head)
	var lamp := SpotLight3D.new()
	lamp.light_color = Color(1.0, 0.95, 0.8)
	lamp.light_energy = 3.0
	lamp.spot_range = 18.0
	lamp.spot_angle = 30.0
	lamp.shadow_enabled = false
	lamp.position = Vector3(0, 1.6, 0)
	root.add_child(lamp)
	return root

func _clear_remote_nodes() -> void:
	for id in remote_nodes.keys():
		var n: Node3D = remote_nodes[id]
		if is_instance_valid(n):
			n.queue_free()
	remote_nodes.clear()

func _update_remote_nodes(delta: float) -> void:
	if net == null or net.peers.size() == 0:
		return
	_sync_remote_nodes()
	for id in net.peers.keys():
		var n: Node3D = remote_nodes.get(id, null)
		if n == null:
			continue
		var d: Dictionary = net.peers[id]
		var target: Vector3 = d["p"]
		n.global_position = n.global_position.lerp(target, clampf(delta * 12.0, 0.0, 1.0))
		n.rotation.y = d["ry"]
		var lamp: SpotLight3D = n.get_child(2)
		if lamp != null:
			lamp.visible = bool(d["flash"])

func _device_info() -> String:
	return "Godot %s | renderer %s | %s (%s) | GL %s | %s %s" % [
		Engine.get_version_info().string,
		ProjectSettings.get_setting("rendering/renderer/rendering_method", "?"),
		RenderingServer.get_video_adapter_name(),
		RenderingServer.get_video_adapter_vendor(),
		RenderingServer.get_video_adapter_api_version(),
		OS.get_name(), OS.get_version()]

func _show_credits(show_it: bool) -> void:
	if credits_panel == null:
		return
	credits_panel.visible = show_it
	panel.visible = not show_it and paused

func _on_check_updates() -> void:
	if _pending_update.has("url"):
		updater.download_and_install(_pending_update["url"], _pending_update["version"])
		update_btn.disabled = true
		return
	updater.check_latest()

func _on_update_found(version: String, url: String, notes: String) -> void:
	_pending_update = {"version": version, "url": url}
	panel_status.text = "Version %s is out.\n%s" % [version, notes.substr(0, 160)]
	update_btn.text = "Download and install %s" % version

func _set_paused(p: bool) -> void:
	paused = p
	panel.visible = p
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if p else Input.MOUSE_MODE_CAPTURED
	center_label.text = ""
	if player != null:
		player.input_enabled = not p

# -------------------------------------------------------------- menu ----

func _clear_level() -> void:
	for m in monsters:
		if is_instance_valid(m):
			m.queue_free()
	monsters.clear()
	if is_instance_valid(door):
		door.queue_free()
	door = null
	if is_instance_valid(player):
		player.queue_free()
	player = null
	if is_instance_valid(world):
		world.queue_free()
	world = null

func _show_menu() -> void:
	_clear_level()
	st = St.MENU
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	center_label.text = "BACKROOMS: YELLOW CORP\n\npress ENTER to start\n\nWASD move   SHIFT run   F flashlight   ESC settings + online"
	hint_label.text = "v" + VERSION
	lvl_label.text = ""
	phase_label.text = ""
	items_label.text = ""

func start_run() -> void:
	total_items = 0
	level_index = 0
	run_seed = rng.randi()
	center_label.text = ""
	st = St.PLAY
	paused = false
	_build_level()

# ------------------------------------------------------------- level ----

func _build_level() -> void:
	_clear_level()
	var lvl := level_index + 1

	world = WorldBuilder.new()
	world.name = "World"
	add_child(world)
	world.generate(lvl, run_seed + level_index * 1013)

	# pick a spawn cell with some room around it, so you never open the game
	# nose-first into a wall
	var spawn_cell := Vector2i(1, 1)
	var best_open := -1
	for i in range(14):
		var c: Vector2i = world.random_cell(Vector2i(1, 1), 0)
		var run := 0
		for side in [1, 2, 4, 8]:
			run = maxi(run, int(world.open_run(c.x, c.y, side)))
		if run > best_open:
			best_open = run
			spawn_cell = c
	player = PlayerScript.new()
	player.name = "Player"
	add_child(player)
	var spawn_pos: Vector3 = world.cell_center(spawn_cell.x, spawn_cell.y) + Vector3(0, 0.1, 0)
	if net != null and net.is_online():
		# same maze for everyone, but nobody starts inside another player
		var a := float(abs(net.my_id.hash()) % 628) / 100.0
		spawn_pos += Vector3(cos(a), 0.0, sin(a)) * 1.3
	player.global_position = spawn_pos
	player.input_enabled = true
	# face the longest open direction so you never spawn nose-first into a wall
	var best_side := 0
	var best_run := -1
	for side in [1, 2, 4, 8]:
		var run: int = world.open_run(spawn_cell.x, spawn_cell.y, side)
		if run > best_run:
			best_run = run
			best_side = side
	var yaws := {1: 0.0, 2: -PI * 0.5, 4: PI, 8: PI * 0.5}
	player.yaw = yaws[best_side]
	player.rotation.y = player.yaw

	# --- pickups: 9 loot + 1 key ---
	level_items = 0
	level_key = false
	var used: Array = [spawn_cell]
	for i in range(ITEMS_PER_LEVEL):
		var kind := "key" if i == ITEMS_PER_LEVEL - 1 else "loot"
		var cell: Vector2i = world.random_cell(spawn_cell, 3)
		var tries := 0
		while used.has(cell) and tries < 40:
			cell = world.random_cell(spawn_cell, 3)
			tries += 1
		used.append(cell)
		var p = PickupScript.new()
		p.setup(kind)
		add_child(p)
		p.global_position = world.cell_center(cell.x, cell.y) + Vector3(0, 1.0, 0)
		p.collected.connect(_on_pickup)

	# --- exit door at the farthest cell ---
	var exit_cell: Vector2i = world.farthest_cell(spawn_cell)
	_make_door(world.cell_center(exit_cell.x, exit_cell.y))

	# --- entities ---
	var count := clampi(int(ceil(lvl / 3.0)), 1, 8)
	for i in range(count):
		var m = MonsterScript.new()
		m.world = world
		m.target = player
		add_child(m)
		m.sleep()
		m.caught.connect(_on_caught)
		monsters.append(m)

	# --- timers ---
	phase = "safe"
	phase_time = float(maxi(8, 60 - 4 * lvl))
	if _tf:
		_tf_pickups_done = 0
	_update_hud()

func _make_door(pos: Vector3) -> void:
	door = Area3D.new()
	door.name = "ExitDoor"
	door.collision_layer = 0
	door.collision_mask = 1
	door.monitoring = false
	door.position = pos + Vector3(0, 0, 0)
	add_child(door)

	var cs := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(1.6, 2.4, 1.6)
	cs.shape = bs
	cs.position = Vector3(0, 1.2, 0)
	door.add_child(cs)

	var frame := MeshInstance3D.new()
	var fm := BoxMesh.new()
	fm.size = Vector3(1.8, 2.6, 0.25)
	frame.mesh = fm
	frame.position = Vector3(0, 1.3, 0)
	var fmat := StandardMaterial3D.new()
	fmat.albedo_color = Color(0.15, 0.13, 0.1)
	frame.material_override = fmat
	door.add_child(frame)

	var panel := MeshInstance3D.new()
	var pm := BoxMesh.new()
	pm.size = Vector3(1.4, 2.2, 0.12)
	panel.mesh = pm
	panel.position = Vector3(0, 1.1, 0.1)
	var pmat := StandardMaterial3D.new()
	pmat.albedo_color = Color(0.35, 0.95, 0.4)
	pmat.emission_enabled = true
	pmat.emission = Color(0.3, 1.0, 0.35)
	pmat.emission_energy_multiplier = 2.2
	panel.material_override = pmat
	door.add_child(panel)

	door_light = OmniLight3D.new()
	door_light.light_color = Color(0.4, 1.0, 0.45)
	door_light.light_energy = 2.5
	door_light.omni_range = 8.0
	door_light.position = Vector3(0, 1.4, 0)
	door.add_child(door_light)

	door.visible = false
	door.body_entered.connect(_on_door)

func _on_pickup(kind: String) -> void:
	if kind == "key":
		level_key = true
		level_items += 1
		total_items += 1
		hint_label.text = "Key found. Find the exit."
	else:
		level_items += 1
		total_items += 1
	if audio != null:
		audio.play_pickup()
	_update_hud()

func _on_door(_b: Node3D) -> void:
	if st != St.PLAY:
		return
	print("[door] player entered the door on L%d (phase=%s)" % [level_index + 1, phase])
	if phase == "exit" or phase == "boss":
		_finish_level()

func _on_caught() -> void:
	if st != St.PLAY:
		return
	death_reason = "The entity caught you on level %d." % (level_index + 1)
	_end_run(false)

# ------------------------------------------------------------ phases ----

func _start_hunt() -> void:
	phase = "danger"
	var lvl := level_index + 1
	phase_time = float(mini(110, 50 + 5 * lvl))
	var player_cell: Vector2i = world.world_to_cell(player.global_position)
	var dist = world.distances_from(player_cell)
	var far: Array = []
	for i in range(dist.size()):
		if dist[i] >= 8:
			far.append(Vector2i(i % world.gw, i / world.gw))
	for i in range(monsters.size()):
		var m = monsters[i]
		var cell: Vector2i
		if far.size() > 0:
			cell = far[rng.randi_range(0, far.size() - 1)]
		else:
			cell = world.farthest_cell(player_cell)
		m.wake(cell, 2.4 + 0.12 * lvl)
	hint_label.text = "It woke up. Run."
	if audio != null:
		audio.play_sting()

func _open_door() -> void:
	phase = "exit"
	phase_time = 0.0
	door.visible = true
	door.set_deferred("monitoring", true)
	hint_label.text = "The exit door is open."

func _finish_level() -> void:
	if level_index >= LEVEL_COUNT - 1:
		_start_boss()
	else:
		level_index += 1
		_build_level()

func _start_boss() -> void:
	# The last hunt. Survive it, and the run is judged on what you collected.
	phase = "boss"
	phase_time = BOSS_HUNT_SEC
	door.visible = false
	door.set_deferred("monitoring", false)
	var player_cell: Vector2i = world.world_to_cell(player.global_position)
	var far = world.farthest_cell(player_cell)
	for i in range(monsters.size()):
		monsters[i].wake(far, 3.4)
	hint_label.text = "BOSS: survive %.0f seconds" % BOSS_HUNT_SEC

func _end_run(won: bool) -> void:
	st = St.WIN if won else St.DEAD
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if player != null:
		player.input_enabled = false
	if won:
		center_label.text = "YOU ESCAPED\n\npickups: %d / %d\n\npress ENTER to run again" % [total_items, LEVEL_COUNT * ITEMS_PER_LEVEL]
	else:
		center_label.text = "%s\n\npickups: %d\n\npress ENTER to run again" % [death_reason, total_items]
	hint_label.text = ""

# -------------------------------------------------------------- loop ----

func _process(delta: float) -> void:
	if st == St.PLAY and not paused:
		if phase == "safe" or phase == "danger" or phase == "boss":
			phase_time -= delta
			if phase_time <= 0.0:
				if phase == "safe":
					_start_hunt()
				elif phase == "danger":
					_open_door()
				elif phase == "boss":
					_judge_run()
		_update_hud()
	fps_label.text = "%d fps" % Engine.get_frames_per_second()
	if st == St.PLAY:
		if OS.get_cmdline_user_args().has("--fakepeer") and net != null and player != null:
			# visual check only: pretend a second player stands 4 m ahead
			var fwd: Vector3 = -player.global_transform.basis.z
			net.peers["fake"] = {"p": player.global_position + fwd * 4.0, "ry": 0.0, "flash": true, "lv": 1, "t": Time.get_ticks_msec() / 1000.0}
		_update_remote_nodes(delta)
	if _autotest and net != null and OS.get_cmdline_user_args().has("--online"):
		_online_log_t += delta
		if _online_log_t > 2.0:
			_online_log_t = 0.0
			print("[online] peers=%d avatars=%d online=%s seed=%d" % [net.peers.size(), remote_nodes.size(), str(net.is_online()), run_seed])
	if st == St.PLAY and player != null and not paused and audio != null:
		var planar: float = Vector2(player.velocity.x, player.velocity.z).length()
		audio.footstep(Input.is_physical_key_pressed(KEY_SHIFT), delta, planar > 0.6 and player.is_on_floor())
	if _tf and (st == St.WIN or st == St.DEAD):
		print("[flow] RUN ENDED state=%s total_items=%d" % ["WIN" if st == St.WIN else "DEAD", total_items])
		get_tree().quit()
	if _tf and st == St.PLAY:
		_tf_t += delta
		if _tf_t > 0.12:
			_tf_t = 0.0
			_run_flow_step()
	if _autotest and OS.get_cmdline_user_args().has("--sim"):
		_sim_t += delta
		if _sim_t >= 1.0:
			_sim_t = 0.0
			_sim_i += 1
			var d := -1.0
			if monsters.size() > 0 and is_instance_valid(monsters[0]):
				d = monsters[0].global_position.distance_to(player.global_position)
			var mp := Vector3.ZERO
			if monsters.size() > 0 and is_instance_valid(monsters[0]):
				mp = monsters[0].global_position
			print("[sim] t=%ds phase=%s left=%.1f state=%d dist=%.2f mpos=%s ppos=%s items=%d" % [
				_sim_i, phase, phase_time, st, d, str(mp.round()), str(player.global_position.round()), total_items])
			if _sim_i > 32:
				get_tree().quit()
	if _shot_path != "":
		_shot_wait -= delta
		if _shot_wait <= 0.0:
			_save_shot(_shot_path)
			_shot_turn += 1
			if _shot_turn <= 3:
				player.yaw += PI * 0.5
				player.rotation.y = player.yaw
				_shot_wait = 0.6
			else:
				get_tree().quit()

func _judge_run() -> void:
	if total_items >= RUN_MIN_ITEMS:
		_end_run(true)
	else:
		death_reason = "The hunt ended with %d pickups. You needed %d." % [total_items, RUN_MIN_ITEMS]
		_end_run(false)

func _update_hud() -> void:
	if st != St.PLAY:
		return
	lvl_label.text = "LEVEL %d / %d" % [level_index + 1, LEVEL_COUNT]
	var phase_name := "SAFE"
	if phase == "danger":
		phase_name = "HUNT"
	elif phase == "exit":
		phase_name = "EXIT OPEN"
	elif phase == "boss":
		phase_name = "BOSS"
	if phase == "exit":
		phase_label.text = "%s" % phase_name
	else:
		phase_label.text = "%s   %ds" % [phase_name, int(ceil(maxf(phase_time, 0.0)))]
	items_label.text = "PICKUPS %d / %d   (run %d)" % [level_items, ITEMS_PER_LEVEL, total_items]

func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k: int = event.keycode
		if k == KEY_ENTER or k == KEY_KP_ENTER:
			if st == St.MENU or st == St.DEAD or st == St.WIN:
				start_run()
		elif k == KEY_ESCAPE:
			if credits_panel != null and credits_panel.visible:
				_show_credits(false)
			elif st == St.PLAY:
				_set_paused(not paused)
		elif k == KEY_F:
			if player != null and st == St.PLAY:
				player.toggle_flash()
		elif k == KEY_F11:
			var w := get_window()
			if w != null:
				w.mode = Window.MODE_WINDOWED if w.mode == Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
	elif event is InputEventMouseButton and event.pressed:
		if st == St.PLAY and not paused and Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _save_shot(path: String) -> void:
	var img := get_viewport().get_texture().get_image()
	var out := path
	if _shot_turn > 0:
		out = path.get_basename() + "_" + str(_shot_turn) + ".png"
	img.save_png(out)
	print("[shot] saved ", out, " ", img.get_width(), "x", img.get_height())

func _dbg_ray() -> void:
	var cam: Camera3D = player.cam
	var from := cam.global_position
	var to := from + (-cam.global_transform.basis.z) * 3.0
	var q := PhysicsRayQueryParameters3D.create(from, to)
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if hit.is_empty():
		print("[dbg] nothing within 3m ahead of the camera")
	else:
		print("[dbg] hit at ", hit.position, " collider=", hit.collider.name if hit.collider else "?")
	var q2 := PhysicsRayQueryParameters3D.create(from, from + Vector3(0, -3, 0))
	var h2 := get_world_3d().direct_space_state.intersect_ray(q2)
	print("[dbg] floor hit: ", h2.get("position", "none"))
	print("[dbg] camera at ", from, " walls node children: ", world.get_child_count())

func _run_flow_step() -> void:
	if _tf_pickups_done < _tf_per_level:
		var list := get_tree().get_nodes_in_group("pickups")
		if list.size() > 0:
			var target_node: Node3D = list[0]
			player.global_position = target_node.global_position + Vector3(0, 0.05, 0)
			_tf_pickups_done += 1
			print("[flow] L%d pickup -> level_items=%d total=%d" % [level_index + 1, level_items, total_items])
			return
		_tf_pickups_done = _tf_per_level
	if phase == "safe" or phase == "danger" or phase == "boss":
		phase_time = 0.02
	if phase == "exit" and door != null:
		print("[flow] L%d exit reached: total=%d state=%d phase=%s" % [level_index + 1, total_items, st, phase])
		player.global_position = door.global_position + Vector3(0, 0.1, 0)
