extends Node3D
## Procedural backrooms maze.
##
## The map is a grid of cells. Each cell stores which of its four sides are
## open as a bit mask. Walls are drawn with one MultiMesh (a single draw
## call) and collide through one concave shape built from the same boxes,
## which keeps it cheap on old GPUs.

const CELL := 4.0          # metres per grid cell
const WALL_H := 3.0
const WALL_T := 0.3

const SIDE_N := 1
const SIDE_E := 2
const SIDE_S := 4
const SIDE_W := 8

var gw := 22
var gh := 22
var open := PackedInt32Array()
var rng := RandomNumberGenerator.new()

# wall texture material is created once and reused
var wall_mat: StandardMaterial3D
var floor_mat: StandardMaterial3D
var ceil_mat: StandardMaterial3D

func generate(level: int, seed_value: int) -> void:
	rng.seed = seed_value
	gw = int(min(30.0, 16.0 + level * 2.0))
	gh = gw
	open.resize(gw * gh)
	open.fill(0)
	_carve_maze()
	_knock_extra_doors()
	_make_materials()
	_build_geometry()

# ---------------------------------------------------------------- grid ----

func _idx(x: int, z: int) -> int:
	return z * gw + x

func is_open(x: int, z: int, side: int) -> bool:
	if x < 0 or z < 0 or x >= gw or z >= gh:
		return false
	return (open[_idx(x, z)] & side) != 0

func _open_side(x: int, z: int, side: int) -> void:
	if x < 0 or z < 0 or x >= gw or z >= gh:
		return
	open[_idx(x, z)] |= side
	var nx := x
	var nz := z
	var opp := side
	match side:
		SIDE_N:
			nz = z - 1
			opp = SIDE_S
		SIDE_S:
			nz = z + 1
			opp = SIDE_N
		SIDE_E:
			nx = x + 1
			opp = SIDE_W
		SIDE_W:
			nx = x - 1
			opp = SIDE_E
	if nx >= 0 and nz >= 0 and nx < gw and nz < gh:
		open[_idx(nx, nz)] |= opp

func _carve_maze() -> void:
	# Recursive backtracker: every cell gets visited, passages get carved.
	var visited := PackedByteArray()
	visited.resize(gw * gh)
	visited.fill(0)
	var stack: Array[Vector2i] = []
	stack.append(Vector2i(1, 1))
	visited[_idx(1, 1)] = 1
	while stack.size() > 0:
		var c: Vector2i = stack[stack.size() - 1]
		var opts: Array = []
		if c.x > 1 and visited[_idx(c.x - 1, c.y)] == 0:
			opts.append([Vector2i(c.x - 1, c.y), SIDE_W])
		if c.x < gw - 2 and visited[_idx(c.x + 1, c.y)] == 0:
			opts.append([Vector2i(c.x + 1, c.y), SIDE_E])
		if c.y > 1 and visited[_idx(c.x, c.y - 1)] == 0:
			opts.append([Vector2i(c.x, c.y - 1), SIDE_N])
		if c.y < gh - 2 and visited[_idx(c.x, c.y + 1)] == 0:
			opts.append([Vector2i(c.x, c.y + 1), SIDE_S])
		if opts.is_empty():
			stack.pop_back()
			continue
		var pick: Array = opts[rng.randi_range(0, opts.size() - 1)]
		var nc: Vector2i = pick[0]
		_open_side(c.x, c.y, int(pick[1]))
		visited[_idx(nc.x, nc.y)] = 1
		stack.append(nc)

func _knock_extra_doors() -> void:
	# Loops make it feel like rooms instead of a perfect maze, and give you
	# more than one way to run from something.
	for z in range(1, gh - 1):
		for x in range(1, gw - 1):
			if rng.randf() < 0.16:
				_open_side(x, z, SIDE_E)
			if rng.randf() < 0.16:
				_open_side(x, z, SIDE_S)

func cell_center(x: int, z: int) -> Vector3:
	return Vector3((x - (gw - 1) * 0.5) * CELL, 0.0, (z - (gh - 1) * 0.5) * CELL)

func random_cell(min_dist_from: Vector2i, min_dist: int) -> Vector2i:
	var best := Vector2i(1, 1)
	for _i in range(80):
		var c := Vector2i(rng.randi_range(1, gw - 2), rng.randi_range(1, gh - 2))
		if absi(c.x - min_dist_from.x) + absi(c.y - min_dist_from.y) >= min_dist:
			return c
	return best

## Breadth-first distances from a start cell, as a flat array of cell steps.
func distances_from(start: Vector2i) -> PackedInt32Array:
	var dist := PackedInt32Array()
	dist.resize(gw * gh)
	dist.fill(-1)
	var q: Array[Vector2i] = []
	dist[_idx(start.x, start.y)] = 0
	q.append(start)
	var head := 0
	while head < q.size():
		var c: Vector2i = q[head]
		head += 1
		var d := dist[_idx(c.x, c.y)]
		for nb in _neighbours(c):
			if dist[_idx(nb.x, nb.y)] == -1:
				dist[_idx(nb.x, nb.y)] = d + 1
				q.append(nb)
	return dist

func farthest_cell(from_cell: Vector2i) -> Vector2i:
	var dist := distances_from(from_cell)
	var best := from_cell
	var best_d := -1
	for i in range(dist.size()):
		if dist[i] > best_d:
			best_d = dist[i]
			best = Vector2i(i % gw, i / gw)
	return best

func _neighbours(c: Vector2i) -> Array:
	var out: Array = []
	if is_open(c.x, c.y, SIDE_N) and c.y > 0:
		out.append(Vector2i(c.x, c.y - 1))
	if is_open(c.x, c.y, SIDE_S) and c.y < gh - 1:
		out.append(Vector2i(c.x, c.y + 1))
	if is_open(c.x, c.y, SIDE_E) and c.x < gw - 1:
		out.append(Vector2i(c.x + 1, c.y))
	if is_open(c.x, c.y, SIDE_W) and c.x > 0:
		out.append(Vector2i(c.x - 1, c.y))
	return out

## Shortest path of cells from a to b (includes both ends). Empty if no path.
func find_path(a: Vector2i, b: Vector2i) -> Array:
	if a.x < 0 or a.y < 0 or a.x >= gw or a.y >= gh:
		return []
	if b.x < 0 or b.y < 0 or b.x >= gw or b.y >= gh:
		return []
	var prev := PackedInt32Array()
	prev.resize(gw * gh)
	prev.fill(-2)
	prev[_idx(a.x, a.y)] = -1
	var q: Array[Vector2i] = [a]
	var head := 0
	var found := false
	while head < q.size():
		var c: Vector2i = q[head]
		head += 1
		if c == b:
			found = true
			break
		for nb in _neighbours(c):
			if prev[_idx(nb.x, nb.y)] == -2:
				prev[_idx(nb.x, nb.y)] = _idx(c.x, c.y)
				q.append(nb)
	if not found:
		return []
	var path: Array = []
	var cur := _idx(b.x, b.y)
	while cur != -1:
		path.push_front(Vector2i(cur % gw, cur / gw))
		cur = prev[cur]
	return path

## How many cells you can see straight ahead from (x,z) before a wall.
func open_run(x: int, z: int, side: int) -> int:
	var dx := 0
	var dz := 0
	match side:
		SIDE_N: dz = -1
		SIDE_S: dz = 1
		SIDE_E: dx = 1
		SIDE_W: dx = -1
	var run := 0
	var cx := x
	var cz := z
	while run < 20 and is_open(cx, cz, side):
		cx += dx
		cz += dz
		run += 1
		if cx < 0 or cz < 0 or cx >= gw or cz >= gh:
			break
	return run

func world_to_cell(p: Vector3) -> Vector2i:
	var x := int(round(p.x / CELL + (gw - 1) * 0.5))
	var z := int(round(p.z / CELL + (gh - 1) * 0.5))
	return Vector2i(clampi(x, 0, gw - 1), clampi(z, 0, gh - 1))

# ------------------------------------------------------------ geometry ----

func _tex(path: String, tint: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = tint
	if ResourceLoader.exists(path):
		m.albedo_texture = load(path)
	m.uv1_scale = Vector3(1.0, 1.0, 1.0)
	m.roughness = 0.9
	return m

func _make_materials() -> void:
	wall_mat = _tex("res://assets/textures/wallpaper/color.jpg", Color(0.92, 0.86, 0.55))
	wall_mat.uv1_scale = Vector3(2.0, 1.5, 1.0)
	floor_mat = _tex("res://assets/textures/carpet/color.jpg", Color(0.85, 0.75, 0.5))
	floor_mat.uv1_scale = Vector3(float(gw), float(gh), 1.0)
	ceil_mat = _tex("res://assets/textures/ceiling/color.jpg", Color(0.9, 0.88, 0.78))
	ceil_mat.uv1_scale = Vector3(float(gw), float(gh), 1.0)

func _build_geometry() -> void:
	# --- walls: collect box transforms, then draw them in one MultiMesh ---
	var boxes: Array = []          # [center: Vector3, size: Vector3]
	for z in range(gh):
		for x in range(gw):
			var c := cell_center(x, z)
			if not is_open(x, z, SIDE_N):
				boxes.append([c + Vector3(0, WALL_H * 0.5, -CELL * 0.5), Vector3(CELL + WALL_T, WALL_H, WALL_T)])
			if not is_open(x, z, SIDE_W):
				boxes.append([c + Vector3(-CELL * 0.5, WALL_H * 0.5, 0), Vector3(WALL_T, WALL_H, CELL + WALL_T)])
			# only the two far edges, so shared walls are not drawn twice
			if x == gw - 1:
				boxes.append([c + Vector3(CELL * 0.5, WALL_H * 0.5, 0), Vector3(WALL_T, WALL_H, CELL + WALL_T)])
			if z == gh - 1:
				boxes.append([c + Vector3(0, WALL_H * 0.5, CELL * 0.5), Vector3(CELL + WALL_T, WALL_H, WALL_T)])

	var box_mesh := BoxMesh.new()
	box_mesh.size = Vector3(1, 1, 1)
	box_mesh.material = wall_mat

	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = box_mesh
	mm.instance_count = boxes.size()
	for i in range(boxes.size()):
		var b: Array = boxes[i]
		var center: Vector3 = b[0]
		var size: Vector3 = b[1]
		var xf := Transform3D(Basis().scaled(size), center)
		mm.set_instance_transform(i, xf)
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.name = "Walls"
	add_child(mmi)

	# --- floor + ceiling ---
	var span_x := gw * CELL
	var span_z := gh * CELL
	_add_plane(Vector3(0, 0, 0), Vector3(span_x, span_z, 0), floor_mat, "Floor")
	_add_plane(Vector3(0, WALL_H, 0), Vector3(span_x, span_z, 0), ceil_mat, "Ceiling")

	_add_ceiling_lights()

	# --- collision: floor slab + wall triangles in one static body ---
	var body := StaticBody3D.new()
	body.name = "Collision"
	var floor_cs := CollisionShape3D.new()
	var floor_shape := BoxShape3D.new()
	floor_shape.size = Vector3(span_x + 4.0, 1.0, span_z + 4.0)
	floor_cs.shape = floor_shape
	floor_cs.position = Vector3(0, -0.5, 0)
	body.add_child(floor_cs)

	var tris := PackedVector3Array()
	for b in boxes:
		_append_box(tris, b[0], b[1])
	var wall_cs := CollisionShape3D.new()
	var wall_shape := ConcavePolygonShape3D.new()
	wall_shape.set_faces(tris)
	wall_cs.shape = wall_shape
	body.add_child(wall_cs)
	add_child(body)

func _add_ceiling_lights() -> void:
	# Fluorescent panels with a real light. Capped so an old GPU is not
	# asked to light the whole map at once.
	var placed := 0
	for z in range(1, gh - 1):
		for x in range(1, gw - 1):
			if placed >= 22:
				break
			if rng.randf() > 0.22:
				continue
			var c := cell_center(x, z)
			var panel := MeshInstance3D.new()
			var pm := BoxMesh.new()
			pm.size = Vector3(1.7, 0.08, 0.55)
			panel.mesh = pm
			panel.position = c + Vector3(0, WALL_H - 0.06, 0)
			var m := StandardMaterial3D.new()
			m.albedo_color = Color(1.0, 0.97, 0.85)
			m.emission_enabled = true
			m.emission = Color(1.0, 0.96, 0.8)
			m.emission_energy_multiplier = 1.8
			panel.material_override = m
			add_child(panel)

			var lamp := OmniLight3D.new()
			lamp.light_color = Color(1.0, 0.93, 0.72)
			lamp.light_energy = 3.2
			lamp.omni_range = 15.0
			lamp.omni_attenuation = 1.2
			lamp.shadow_enabled = false
			lamp.position = c + Vector3(0, WALL_H - 0.25, 0)
			add_child(lamp)
			placed += 1

func _add_plane(center: Vector3, size: Vector3, mat: Material, node_name: String) -> void:
	var mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(size.x, size.y)
	pm.material = mat
	mi.mesh = pm
	mi.position = center
	if node_name == "Ceiling":
		mi.rotation.x = PI
	mi.name = node_name
	add_child(mi)

func _append_box(tris: PackedVector3Array, center: Vector3, size: Vector3) -> void:
	var h := size * 0.5
	var p := [
		center + Vector3(-h.x, -h.y, -h.z), center + Vector3(h.x, -h.y, -h.z),
		center + Vector3(h.x, -h.y, h.z), center + Vector3(-h.x, -h.y, h.z),
		center + Vector3(-h.x, h.y, -h.z), center + Vector3(h.x, h.y, -h.z),
		center + Vector3(h.x, h.y, h.z), center + Vector3(-h.x, h.y, h.z),
	]
	var faces := [
		[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6],
		[0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2],
		[2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0],
	]
	for f in faces:
		tris.append(p[f[0]])
		tris.append(p[f[1]])
		tris.append(p[f[2]])
