extends Node
## Small audio helper: ambient loop, footsteps, pickups, stingers.
##
## All sounds are the CC0/CC-BY files that already ship with the web
## version of the game, copied into godot/assets/audio.

var _amb: AudioStreamPlayer
var _steps: Array[AudioStreamPlayer] = []
var _next_step := 0
var _step_timer := 0.0

var pickup_stream: AudioStream
var sting_stream: AudioStream

func _ready() -> void:
	_amb = AudioStreamPlayer.new()
	_amb.volume_db = -12.0
	add_child(_amb)
	var hum := load("res://assets/audio/amb_hum_loop.ogg")
	if hum != null:
		_amb.stream = hum
		_amb.play()

	for i in range(3):
		var p := AudioStreamPlayer.new()
		p.volume_db = -8.0
		add_child(p)
		_steps.append(p)
	pickup_stream = load("res://assets/audio/pickup.ogg")
	sting_stream = load("res://assets/audio/scare_scream.ogg")

func footstep(running: bool, delta: float, moving: bool) -> void:
	if not moving:
		_step_timer = 0.0
		return
	_step_timer -= delta
	if _step_timer > 0.0:
		return
	_step_timer = 0.34 if running else 0.52
	var p := _steps[_next_step]
	_next_step = (_next_step + 1) % _steps.size()
	var idx := randi_range(1, 4)
	var s := load("res://assets/audio/step_carpet_0%d.ogg" % idx)
	if s != null:
		p.stream = s
		p.pitch_scale = randf_range(0.94, 1.08)
		p.play()

func play_pickup() -> void:
	_play_one(pickup_stream, -4.0)

func play_sting() -> void:
	_play_one(sting_stream, -6.0)

func _play_one(stream: AudioStream, db: float) -> void:
	if stream == null:
		return
	var p := AudioStreamPlayer.new()
	p.stream = stream
	p.volume_db = db
	add_child(p)
	p.finished.connect(p.queue_free)
	p.play()
