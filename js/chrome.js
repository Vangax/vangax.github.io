(function () {
  'use strict';
  var stage = document.querySelector('.xg-stage-window');
  var canvas = document.getElementById('xg-chrome');
  if (!stage || !canvas) return;

  var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) { canvas.remove(); return; }

  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 uRes,uCtr,uRot;uniform float uT,uBeat,uUnit;uniform sampler2D uSky;',
    'mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}',
    'float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}',
    'float blade(vec3 p,float len,float r,float bend){',
    '  float x=clamp(p.x/len,0.,1.);p.y-=bend*p.x*p.x;p.z-=.16*sin(p.x*2.2);',
    '  float w=r*(1.-x)*(1.-x*.35)+.004;',
    '  vec2 q=vec2(length(p.yz*vec2(1.,1.5)),p.x-clamp(p.x,0.,len));',
    '  return (length(q)-w)*.55;}',
    'float map(vec3 p){',
    '  float t=uT*.35;p.xz*=R(uRot.x);p.yz*=R(uRot.y);',
    '  float d=length(p*vec3(1.,1.08,1.25))-(.27+.12*uBeat);',
    '  for(int i=0;i<5;i++){float f=float(i);vec3 q=p;',
    '    q.xy*=R(f*1.2566+t*.6+.25*sin(t+f));q.xz*=R(.55*sin(t*.8+f*2.1));',
    '    float l=1.35+.32*sin(f*2.4+t)+.35*uBeat;',
    '    d=smin(d,blade(q,l,.17,.30*(mod(f,2.)<.5?1.:-.8)),.17);}',
    '  vec3 q=p;q.yz*=R(1.15+.2*sin(t));q.xy*=R(t);',
    '  float ring=length(vec2(length(q.xy)-1.22,q.z))-.022;',
    '  return min(d+.012*sin(7.*p.x+uT)*sin(6.*p.y-uT*.8),ring);}',
    'vec3 nrm(vec3 p){vec2 e=vec2(.0025,-.0025);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}',
    'float mir(float x){return abs(fract(x*.5)*2.-1.);}',
    'vec3 env(vec3 r){',
    '  vec2 uv=vec2(mir(atan(r.z,r.x)*.9+.2),mir(r.y*1.6+.3));',
    '  vec3 sky=texture2D(uSky,uv).rgb;sky=mix(sky,vec3(1.),smoothstep(.45,1.,r.y)*.55);',
    '  vec3 flo=mix(vec3(.30,.36,.43),vec3(.97,.98,1.),smoothstep(0.,-.75,r.y));',
    '  vec3 c=mix(flo,sky,smoothstep(-.03,.03,r.y));',
    '  c*=mix(.20,1.,smoothstep(0.,.20,abs(r.y+.02)));',
    '  return c;}',
    'void main(){',
    '  vec2 uv=(gl_FragCoord.xy-uCtr*uRes)/uUnit;',
    '  vec3 ro=vec3(0.,0.,4.6),rd=normalize(vec3(uv,-2.35));',
    '  float b=dot(ro,rd),h=b*b-dot(ro,ro)+4.4;',
    '  if(h<0.){gl_FragColor=vec4(0.);return;}',
    '  h=sqrt(h);float t=-b-h,far=-b+h,near=1e3,px=2.2/uUnit,d;bool hit=false;',
    '  for(int i=0;i<72;i++){d=map(ro+rd*t);near=min(near,d);if(d<.0016){hit=true;break;}t+=d;if(t>far)break;}',
    '  float a=hit?1.:1.-smoothstep(0.,px,near);',
    '  if(a<.01){gl_FragColor=vec4(0.);return;}',
    '  vec3 p=ro+rd*min(t,far),n=nrm(p),r=reflect(rd,n);',
    '  vec3 c=env(r);float f=pow(1.-max(dot(n,-rd),0.),3.);',
    '  c=mix(c,vec3(1.),f*.35);',
    '  c+=pow(max(dot(r,normalize(vec3(.5,.8,.6))),0.),60.)*.9;',
    '  c=clamp((c-.5)*1.12+.5,0.,1.);gl_FragColor=vec4(c*a,a);}'
  ].join('\n');

  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog, U = {};
  function build() {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uCtr', 'uRot', 'uT', 'uBeat', 'uUnit', 'uSky'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([120, 165, 210]));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); });
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'); c.width = 512; c.height = 256;
      c.getContext('2d').drawImage(img, 0, img.height * 0.1, img.width, img.height * 0.36, 0, 0, 512, 256);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } catch (e) {  }
      if (still) draw();
    };
    img.src = 'assets/bgweb.jpg';
  }
  try { build(); } catch (e) { console.warn('chrome.js:', e.message); canvas.remove(); return; }
  stage.classList.add('has-gl');

  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var quality = Math.min(window.devicePixelRatio || 1, 1.5);
  var rx = 0.3, ry = -0.25, vx = 0, vy = 0, beat = 0, clock = 2, last = 0;
  var onScreen = true, frames = 0, spent = 0;

  function size() {
    var w = Math.max(1, Math.round(canvas.clientWidth * quality)), h = Math.max(1, Math.round(canvas.clientHeight * quality));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  }
  function draw() {
    size();
    var small = canvas.clientWidth < 740;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uCtr, small ? 0.5 : 0.47, 0.5);
    gl.uniform1f(U.uUnit, canvas.height * (small ? 0.9 : 0.86));
    gl.uniform2f(U.uRot, rx, ry);
    gl.uniform1f(U.uT, clock);
    gl.uniform1f(U.uBeat, beat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function busy() { return document.hidden || !onScreen || document.body.classList.contains('drawer-open'); }
  function loop(now) {
    requestAnimationFrame(loop);
    if (busy()) { last = 0; return; }
    var dt = last ? Math.min((now - last) / 1000, 0.1) : 0.016;
    if (last) {
      if (now - last < 300) { spent += now - last; frames++; }
      if (spent > 700) {
        if (spent / frames > 21 && quality > 0.45) quality *= 0.78;
        frames = spent = 0;
      }
    }
    last = now;
    var level = window.xgLevel ? window.xgLevel() : 0;
    beat += (level - beat) * (level > beat ? 0.35 : 0.08);
    clock += dt * (1 + beat * 1.5);
    if (!drag) { rx += vx + dt * 0.12; ry += vy; vx *= 0.95; vy *= 0.95; ry += (-0.25 - ry) * 0.01; }
    draw();
  }

  var drag = null;
  stage.addEventListener('pointerdown', function (e) {
    if (e.target.closest('.xg-floating-pane')) return;
    drag = { x: e.clientX, y: e.clientY };
    stage.setPointerCapture(e.pointerId); stage.classList.add('spinning');
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drag) return;
    vx = (e.clientX - drag.x) * 0.008; vy = (e.clientY - drag.y) * 0.006;
    rx += vx; ry += vy; drag = { x: e.clientX, y: e.clientY };
    if (still) draw();
  });
  function drop() { drag = null; stage.classList.remove('spinning'); }
  stage.addEventListener('pointerup', drop);
  stage.addEventListener('pointercancel', drop);

  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); onScreen = false; });
  canvas.addEventListener('webglcontextrestored', function () { build(); onScreen = true; });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { onScreen = en[0].isIntersecting; }).observe(canvas);
  if (still) { draw(); addEventListener('resize', draw); } else requestAnimationFrame(loop);
})();
