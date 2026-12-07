#pragma header
// Glitch da Escuridao: faixas horizontais que pulam de lado + canais vermelho/azul separados.
// uTime: tempo em segundos; uAmount: 0 (nada) a 1 (forte).
// ATENCAO: so ASCII neste arquivo (nada de acentos, nem nos comentarios). No Psych (hxcpp) um
// texto com acento vira UTF-16 e o driver recebe lixo: "Unknown preprocessing directive".
uniform float uTime;
uniform float uAmount;

float rand(vec2 co) {
	return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
	vec2 uv = openfl_TextureCoordv;
	float tick = floor(uTime * 12.0);
	float band = floor(uv.y * 40.0);
	float r = rand(vec2(band, tick));
	// deslocamentos em pixels (openfl_TextureSize = tamanho do atlas inteiro): no maximo 14 + 3 px,
	// menos que a folga de 20 px entre os quadros, para nao ler o quadro vizinho
	vec2 px = 1.0 / openfl_TextureSize;
	if (r > 0.9) {
		uv.x += (r - 0.9) * 140.0 * px.x * uAmount;
	}
	float split = 3.0 * px.x * uAmount;
	vec4 c = flixel_texture2D(bitmap, uv);
	vec4 cr = flixel_texture2D(bitmap, uv + vec2(split, 0.0));
	vec4 cb = flixel_texture2D(bitmap, uv - vec2(split, 0.0));
	// cores pre-multiplicadas: o alfa final e o maior dos tres para a franja nao "estourar"
	gl_FragColor = vec4(cr.r, c.g, cb.b, max(c.a, max(cr.a, cb.a)));
}
