/* Liquid-ice shader for small marks (the AM logo, the nav snowflake): a shape mask + flowing chrome-ice bands,
   with a bevel computed from a blurred copy of the mask. Plain WebGL so it stays tiny. */

const FRAG = `precision highp float;
  uniform sampler2D uMask, uBlur; uniform float uT; uniform vec2 uM; varying vec2 v;
  void main(){
    float m = texture2D(uMask, v).a; if (m < 0.01) { gl_FragColor = vec4(0.); return; }
    float e = 3.0 / 256.0;
    float hx = texture2D(uBlur, v + vec2(e, 0.)).a - texture2D(uBlur, v - vec2(e, 0.)).a;
    float hy = texture2D(uBlur, v + vec2(0., e)).a - texture2D(uBlur, v - vec2(0., e)).a;
    vec3 n = normalize(vec3(-hx * 5., -hy * 5., 1.));
    float h = texture2D(uBlur, v).a;
    vec2 p = v * 3.0 + n.xy * 0.9;
    float flow = sin(p.x * 2.1 + uT * 0.9 + sin(p.y * 3.0 - uT * 0.7)) + sin(p.y * 2.7 - uT * 0.6 + sin(p.x * 2.3 + uT * 0.5));
    float b = fract(flow * 0.32 + h * 1.25 + dot(n.xy, vec2(0.7, 0.45)));
    vec3 c1 = vec3(0.97, 0.99, 1.0), c2 = vec3(0.6, 0.83, 0.98), c3 = vec3(0.1, 0.3, 0.56), c4 = vec3(0.72, 0.7, 0.98);
    vec3 col = b < 0.25 ? mix(c1, c2, b / 0.25) : b < 0.5 ? mix(c2, c3, (b - 0.25) / 0.25) : b < 0.75 ? mix(c3, c4, (b - 0.5) / 0.25) : mix(c4, c1, (b - 0.75) / 0.25);
    col += pow(max(dot(n, normalize(vec3(uM - 0.5, 0.8))), 0.), 22.) * 0.7;
    col = mix(col, c3 * 0.7, smoothstep(0.5, 0.0, h) * 0.45);
    gl_FragColor = vec4(col, m);
  }`;

/** Returns render(t, mx, my) and dispose(). draw(ctx, W, H) paints the white shape on a transparent canvas. */
export function liquid(canvas, draw, blurPx, W = 256, H = 256) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, alpha: true });
  if (!gl) return { render() {}, dispose() {} };
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v=p*0.5+0.5; gl_Position=vec4(p,0.,1.); }'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  const tex = (u, c) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), W, H);
  const bl = document.createElement('canvas'); bl.width = W; bl.height = H; const bg = bl.getContext('2d'); bg.filter = `blur(${blurPx}px)`; bg.drawImage(c, 0, 0);
  tex(0, c); tex(1, bl); gl.uniform1i(gl.getUniformLocation(pr, 'uMask'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'uBlur'), 1);
  const uT = gl.getUniformLocation(pr, 'uT'), uM = gl.getUniformLocation(pr, 'uM');
  return {
    render(t, mx, my) { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(uT, t); gl.uniform2f(uM, mx, my); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

export const drawAM = (family) => (g) => { g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 150px ${family}`; g.fillText('AM', 128, 138); };

export const drawFlake = (g) => {
  g.strokeStyle = '#fff'; g.lineCap = 'round'; g.translate(128, 128);
  for (let k = 0; k < 6; k++) {
    g.save(); g.rotate(k * Math.PI / 3); g.lineWidth = 17; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -108); g.stroke();
    g.lineWidth = 12; [[-58, 30], [-84, 22]].forEach(([y, l]) => { g.beginPath(); g.moveTo(0, y); g.lineTo(-l, y - l); g.moveTo(0, y); g.lineTo(l, y - l); g.stroke(); });
    g.restore();
  }
};
