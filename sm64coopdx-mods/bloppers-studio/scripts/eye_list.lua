-- gerado por tools/gerar.py; para somar uma expressao, veja o README
-- id, nome no menu, textura do olho aberto, meio fechado e fechado (sem as duas ultimas: nao pisca)
local EYES = {
    { id = "happy", name = "Happy", open = "bs_eye_happy" },
    { id = "sad", name = "Sad", open = "bs_eye_sad" },
    { id = "angry", name = "Angry", open = "bs_eye_angry" },
    { id = "mad", name = "Mad", open = "bs_eye_mad" },
    { id = "surprised", name = "Surprised", open = "bs_eye_surprised" },
    { id = "confused", name = "Confused", open = "bs_eye_confused" },
    { id = "derpy", name = "Derpy", open = "bs_eye_derpy" },
    { id = "drunk", name = "Drunk", open = "bs_eye_drunk" },
    { id = "meh", name = "Meh", open = "bs_eye_meh" },
    { id = "sneaky", name = "Sneaky", open = "bs_eye_sneaky" },
    { id = "stressed", name = "Stressed / Sleepy", open = "bs_eye_stressed" },
    { id = "cant_sleep", name = "Can't Sleep", open = "bs_eye_cant_sleep", half = "bs_eye_cant_sleep_half", closed = "bs_eye_cant_sleep_closed" },
    { id = "look_left", name = "Look Left", open = "bs_eye_look_left", half = "bs_eye_look_left_half", closed = "bs_eye_look_left_closed" },
    { id = "look_right", name = "Look Right", open = "bs_eye_look_right", half = "bs_eye_look_right_half", closed = "bs_eye_look_right_closed" },
    { id = "closed", name = "Eyes Closed", open = "bs_eye_closed" },
    { id = "xd", name = "XD", open = "bs_eye_xd" },
    { id = "t_t", name = "T_T", open = "bs_eye_t_t" },
    { id = "kawaii", name = "Kawaii Sugoii", open = "bs_eye_kawaii", half = "bs_eye_kawaii_half", closed = "bs_eye_kawaii_closed" },
    { id = "dot", name = "Dot Eyes", open = "bs_eye_dot" },
    { id = "swag", name = "Swag Glasses", open = "bs_eye_swag" },
    { id = "none", name = "No Eyes", open = "bs_eye_none" },
}
local MOUTHS = {
    { id = "mouth_line", name = "Line Mouth", texture = "bs_mouth_line" },
    { id = "no_stache", name = "No Mustache", texture = "bs_no_stache" },
}
return { eyes = EYES, mouths = MOUTHS }
