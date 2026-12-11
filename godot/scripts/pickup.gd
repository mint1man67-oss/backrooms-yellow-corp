extends Area3D
## A collectable. Nine loot items and one key per level.

signal collected(kind: String)

var kind := "loot"
var _t := 0.0
var _base_y := 0.0

func setup(item_kind: String) -> void:
	kind = item_kind

func _ready() -> void:
	add_to_group("pickups")
	collision_layer = 0
	collision_mask = 1
	monitoring = true
	var cs := CollisionShape3D.new()
	var sh := SphereShape3D.new()
	sh.radius = 0.75
	cs.shape = sh
	add_child(cs)

	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.32, 0.32, 0.32)
	mi.mesh = bm
	var mat := StandardMaterial3D.new()
	if kind == "key":
		mat.albedo_color = Color(0.95, 0.8, 0.25)
		mat.emission_enabled = true
		mat.emission = Color(1.0, 0.75, 0.2)
		mat.emission_energy_multiplier = 1.6
		mi.scale = Vector3(1.25, 1.25, 1.25)
	else:
		mat.albedo_color = Color(0.75, 0.85, 0.95)
		mat.emission_enabled = true
		mat.emission = Color(0.5, 0.7, 0.9)
		mat.emission_energy_multiplier = 0.9
	mi.material_override = mat
	add_child(mi)

	var lamp := OmniLight3D.new()
	lamp.light_color = Color(1.0, 0.85, 0.4) if kind == "key" else Color(0.6, 0.8, 1.0)
	lamp.light_energy = 1.2
	lamp.omni_range = 4.5
	add_child(lamp)

	_base_y = position.y
	body_entered.connect(_on_body)

func _process(delta: float) -> void:
	_t += delta
	rotation.y += delta * 1.6
	position.y = _base_y + sin(_t * 2.2) * 0.09

func _on_body(b: Node3D) -> void:
	if b is CharacterBody3D and b.has_method("toggle_flash"):
		collected.emit(kind)
		queue_free()
