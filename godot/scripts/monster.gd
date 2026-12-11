extends CharacterBody3D
## The entity. Walks the maze grid toward the player once it is awake.

signal caught

const REPATH_TIME := 0.35
const CATCH_DIST := 1.15

var speed := 2.7
var awake := false
var world: Node3D
var target: Node3D

var _repath := 0.0
var _path: Array = []
var _waypoint := Vector3.ZERO
var _cooldown := 0.0

func _ready() -> void:
	collision_layer = 2
	collision_mask = 1
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.4
	cap.height = 1.9
	cs.shape = cap
	cs.position = Vector3(0, 0.95, 0)
	add_child(cs)
	_build_visual()

func _build_visual() -> void:
	# Tall dark silhouette with two glowing eyes. Cheap, and reads clearly
	# in the dark when only the flashlight is on.
	var body := MeshInstance3D.new()
	var bm := CapsuleMesh.new()
	bm.radius = 0.36
	bm.height = 1.85
	bm.radial_segments = 10
	bm.rings = 4
	body.mesh = bm
	body.position = Vector3(0, 0.95, 0)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.05, 0.04, 0.04)
	mat.roughness = 1.0
	body.material_override = mat
	add_child(body)

	for sx in [-0.11, 0.11]:
		var eye := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 0.045
		sm.height = 0.09
		sm.radial_segments = 6
		sm.rings = 3
		eye.mesh = sm
		eye.position = Vector3(sx, 1.62, -0.33)
		var em := StandardMaterial3D.new()
		em.albedo_color = Color(1, 0.25, 0.15)
		em.emission_enabled = true
		em.emission = Color(1, 0.2, 0.1)
		em.emission_energy_multiplier = 4.0
		eye.material_override = em
		add_child(eye)

	var glow := OmniLight3D.new()
	glow.light_color = Color(1, 0.2, 0.15)
	glow.light_energy = 0.8
	glow.omni_range = 4.0
	glow.position = Vector3(0, 1.5, 0)
	add_child(glow)

func wake(at_cell: Vector2i, chase_speed: float) -> void:
	if world == null:
		return
	speed = chase_speed
	global_position = world.cell_center(at_cell.x, at_cell.y) + Vector3(0, 0.05, 0)
	awake = true
	visible = true
	_repath = 0.0

func sleep() -> void:
	awake = false
	visible = false

func _physics_process(delta: float) -> void:
	if not awake or target == null or world == null:
		return
	_cooldown -= delta
	_repath -= delta
	if _repath <= 0.0:
		_repath = REPATH_TIME
		_plan()

	var to_wp := _waypoint - global_position
	to_wp.y = 0.0
	if to_wp.length() < 0.25:
		_plan()
		to_wp = _waypoint - global_position
		to_wp.y = 0.0
	var dir := to_wp.normalized()
	velocity.x = dir.x * speed
	velocity.z = dir.z * speed
	if not is_on_floor():
		velocity.y -= 22.0 * delta
	else:
		velocity.y = -0.1
	move_and_slide()

	if to_wp.length() > 0.05:
		rotation.y = atan2(-dir.x, -dir.z)

	var d := global_position.distance_to(target.global_position)
	if d < CATCH_DIST and _cooldown <= 0.0:
		_cooldown = 2.0
		caught.emit()

func _plan() -> void:
	if target == null:
		return
	var mine: Vector2i = world.world_to_cell(global_position)
	var theirs: Vector2i = world.world_to_cell(target.global_position)
	var path = world.find_path(mine, theirs)
	if path.size() >= 2:
		_path = path
		var nxt: Vector2i = path[1]
		_waypoint = world.cell_center(nxt.x, nxt.y)
	elif path.size() == 1:
		_waypoint = target.global_position
	else:
		_waypoint = target.global_position
