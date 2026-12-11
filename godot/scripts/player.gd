extends CharacterBody3D
## First-person controller: walk, run, look, flashlight.
##
## Everything is built in code so the project has no fragile scene files.

const WALK_SPEED := 4.2
const RUN_SPEED := 6.9
const ACCEL := 14.0
const EYE_HEIGHT := 1.62
const MOUSE_SENS := 0.0021
const GRAVITY := 22.0

var yaw := 0.0
var pitch := 0.0
var input_enabled := false
var flash_on := true

var head: Node3D
var cam: Camera3D
var flash: SpotLight3D

var _bob := 0.0

func _ready() -> void:
	collision_layer = 1
	collision_mask = 1
	var cs := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.34
	cap.height = 1.7
	cs.shape = cap
	cs.position = Vector3(0, 0.85, 0)
	add_child(cs)

	head = Node3D.new()
	head.position = Vector3(0, EYE_HEIGHT, 0)
	add_child(head)

	cam = Camera3D.new()
	cam.fov = 76.0
	cam.near = 0.05
	cam.far = 90.0
	head.add_child(cam)

	flash = SpotLight3D.new()
	flash.light_color = Color(1.0, 0.95, 0.8)
	flash.light_energy = 5.0
	flash.spot_range = 24.0
	flash.spot_angle = 34.0
	flash.spot_attenuation = 0.8
	flash.shadow_enabled = false
	flash.position = Vector3(0.15, -0.08, 0.0)
	cam.add_child(flash)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		yaw -= event.relative.x * MOUSE_SENS
		pitch = clampf(pitch - event.relative.y * MOUSE_SENS, -1.35, 1.35)
		rotation.y = yaw
		head.rotation.x = pitch

func toggle_flash() -> void:
	flash_on = not flash_on
	flash.visible = flash_on

func _physics_process(delta: float) -> void:
	var wish := Vector3.ZERO
	var running := false
	if input_enabled:
		var ix := 0.0
		var iz := 0.0
		if Input.is_physical_key_pressed(KEY_W):
			iz -= 1.0
		if Input.is_physical_key_pressed(KEY_S):
			iz += 1.0
		if Input.is_physical_key_pressed(KEY_A):
			ix -= 1.0
		if Input.is_physical_key_pressed(KEY_D):
			ix += 1.0
		running = Input.is_physical_key_pressed(KEY_SHIFT)
		if ix != 0.0 or iz != 0.0:
			wish = Vector3(ix, 0.0, iz).normalized().rotated(Vector3.UP, rotation.y)

	var speed := RUN_SPEED if running else WALK_SPEED
	var target := wish * speed
	velocity.x = move_toward(velocity.x, target.x, ACCEL * delta * 3.0)
	velocity.z = move_toward(velocity.z, target.z, ACCEL * delta * 3.0)
	if not is_on_floor():
		velocity.y -= GRAVITY * delta
	else:
		velocity.y = -0.1
	move_and_slide()

	# a small head bob so walking feels like walking
	var planar := Vector2(velocity.x, velocity.z).length()
	if planar > 0.4 and is_on_floor():
		_bob += delta * (9.0 if running else 6.5)
		head.position.y = EYE_HEIGHT + sin(_bob) * 0.035
	else:
		head.position.y = lerpf(head.position.y, EYE_HEIGHT, delta * 6.0)
