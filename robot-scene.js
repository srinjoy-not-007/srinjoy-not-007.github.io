// Original scroll-driven robot guide. The product and navigation work without WebGL.
const canvas = document.querySelector('#factory-canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = document.body.classList.contains('motion-paused') || reduced.matches;
let sceneReady = false;

async function start() {
  const T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
  if (!canvas) return;
  const mobile = () => innerWidth <= 760;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x05070b);
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile() ? 1.25 : 1.6));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0x05070b, 0.028);
  const camera = new T.PerspectiveCamera(43, innerWidth / innerHeight, 0.1, 140);
  scene.add(new T.HemisphereLight(0xadcaff, 0x11131c, 2.3));
  const key = new T.DirectionalLight(0xdaedff, 4.2); key.position.set(-4, 7, 8); scene.add(key);
  const rim = new T.DirectionalLight(0x3189ff, 4); rim.position.set(5, 3, -7); scene.add(rim);
  const warm = new T.DirectionalLight(0xffb263, 2.5); warm.position.set(-6, 3, -2); scene.add(warm);
  const materials = {
    shell: new T.MeshStandardMaterial({ color: 0x9daec2, metalness: .65, roughness: .28 }),
    white: new T.MeshStandardMaterial({ color: 0xc8d8e8, metalness: .45, roughness: .3 }),
    dark: new T.MeshStandardMaterial({ color: 0x101d2d, metalness: .7, roughness: .28 }),
    rubber: new T.MeshStandardMaterial({ color: 0x070c13, metalness: .12, roughness: .65 }),
    amber: new T.MeshStandardMaterial({ color: 0xe3982c, metalness: .55, roughness: .3 }),
    blue: new T.MeshBasicMaterial({ color: 0x6adaff }),
    orange: new T.MeshBasicMaterial({ color: 0xffb34f }),
    structure: new T.MeshStandardMaterial({ color: 0x142339, metalness: .55, roughness: .7 }),
    crate: new T.MeshStandardMaterial({ color: 0x263a51, metalness: .1, roughness: .8 }),
  };
  function rounded(w, h, d, radius=.12) {
    const g = new T.BoxGeometry(w,h,d,5,5,5);
    const p = g.attributes.position, normal = new T.Vector3(), inner = new T.Vector3();
    for (let i=0;i<p.count;i++) {
      const v = new T.Vector3().fromBufferAttribute(p,i);
      inner.set(T.MathUtils.clamp(v.x,-w/2+radius,w/2-radius),T.MathUtils.clamp(v.y,-h/2+radius,h/2-radius),T.MathUtils.clamp(v.z,-d/2+radius,d/2-radius));
      normal.copy(v).sub(inner).normalize(); v.copy(inner).addScaledVector(normal,radius);
      p.setXYZ(i,v.x,v.y,v.z);
    }
    g.computeVertexNormals(); return g;
  }
  function mesh(geometry, material, parent, x=0,y=0,z=0) {
    const object = new T.Mesh(geometry,material); object.position.set(x,y,z); parent.add(object); return object;
  }
  function box(w,h,d,material,parent,x=0,y=0,z=0,r=.06) { return mesh(rounded(w,h,d,Math.min(r,w/3,h/3,d/3)),material,parent,x,y,z); }
  function ring(radius,tube,material,parent,x,y,z) { return mesh(new T.TorusGeometry(radius,tube,8,64),material,parent,x,y,z); }
  const robot = new T.Group(); scene.add(robot);
  const body = new T.Group(); robot.add(body);
  box(1.16,1.25,.84,materials.shell,body,0,1.55,0,.2);
  box(.82,.65,.08,materials.dark,body,0,1.65,.44,.07);
  // The illuminated pulse on the chest is a graphic, not live telemetry.
  const pulsePoints = [new T.Vector3(-.26,1.65,.5),new T.Vector3(-.1,1.65,.5),new T.Vector3(-.03,1.84,.5),new T.Vector3(.08,1.43,.5),new T.Vector3(.18,1.65,.5),new T.Vector3(.28,1.65,.5)];
  body.add(new T.Line(new T.BufferGeometry().setFromPoints(pulsePoints),new T.LineBasicMaterial({color:0x6adaff})));
  box(.74,.07,.07,materials.orange,body,0,1.08,.43,.02);
  for (const side of [-1,1]) {
    box(.08,.52,.1,materials.dark,body,side*.52,1.7,.37,.02);
    for(let n=0;n<3;n++) box(.06,.025,.1,materials.blue,body,side*.53,1.53+n*.12,.43,.008);
  }
  mesh(new T.CylinderGeometry(.25,.29,.27,24),materials.dark,body,0,2.3,0);
  const head = new T.Group(); head.position.y=2.85; body.add(head);
  box(1.4,.84,.94,materials.white,head,0,0,0,.22);
  box(1.21,.51,.12,materials.rubber,head,0,.02,.48,.15);
  const leftEye = box(.31,.065,.04,materials.blue,head,-.3,.06,.56,.02);
  const rightEye = box(.31,.065,.04,materials.blue,head,.3,.06,.56,.02);
  const mouth = ring(.09,.012,materials.blue,head,0,-.12,.56); mouth.scale.y=.4;
  for (const s of [-1,1]) {
    box(.13,.37,.52,materials.amber,head,s*.76,0,0,.06);
    const ear=mesh(new T.CylinderGeometry(.1,.1,.14,24),materials.dark,head,s*.83,0,0); ear.rotation.z=Math.PI/2;
  }
  mesh(new T.CylinderGeometry(.025,.035,.31,12),materials.shell,head,.3,.56,-.12);
  mesh(new T.SphereGeometry(.065,16,12),materials.orange,head,.3,.75,-.12);
  const armJoints=[];
  for (const s of [-1,1]) {
    const shoulder = new T.Group(); shoulder.position.set(s*.75,2,0); body.add(shoulder);
    mesh(new T.SphereGeometry(.22,20,16),materials.dark,shoulder);
    const trim=ring(.23,.028,materials.orange,shoulder,0,0,0); trim.rotation.y=Math.PI/2;
    box(.29,.63,.34,materials.shell,shoulder,0,-.43,0,.1);
    const elbow = new T.Group(); elbow.position.y=-.8; shoulder.add(elbow);
    mesh(new T.SphereGeometry(.18,18,14),materials.dark,elbow);
    box(.25,.6,.29,materials.white,elbow,0,-.39,0,.08);
    box(.05,.31,.04,materials.amber,elbow,s*.12,-.35,.13,.01);
    const hand=new T.Group(); hand.position.y=-.77; elbow.add(hand);
    box(.3,.16,.25,materials.dark,hand);
    box(.07,.24,.08,materials.shell,hand,-.12,-.16,.03,.02).rotation.z=-.2;
    box(.07,.24,.08,materials.shell,hand,.12,-.16,.03,.02).rotation.z=.2;
    armJoints.push({shoulder,elbow,side:s});
  }
  mesh(new T.CylinderGeometry(.39,.5,.28,32),materials.dark,body,0,.72,0);
  const base=mesh(new T.CylinderGeometry(.48,.34,.24,32),materials.shell,body,0,.45,0);
  const baseGlow=ring(.48,.035,materials.blue,body,0,.38,0);baseGlow.rotation.x=Math.PI/2;
  const halo=ring(.82,.014,materials.blue,robot,0,.06,0);halo.rotation.x=Math.PI/2;
  const halo2=ring(1.12,.008,new T.MeshBasicMaterial({color:0x3a83c8,transparent:true,opacity:.45}),robot,0,.04,0);halo2.rotation.x=Math.PI/2;
  const fill = new T.PointLight(0x59baff,9,7,2);fill.position.set(0,1.2,2);robot.add(fill);
  // A finite factory aisle: racks, conveyors and manipulators, all invented.
  const floor=mesh(new T.PlaneGeometry(100,140),new T.MeshStandardMaterial({color:0x080e17,metalness:.5,roughness:.6}),scene,0,-1.8,-36);floor.rotation.x=-Math.PI/2;
  const grid=new T.GridHelper(120,80,0x244c6d,0x101f30);grid.position.set(0,-1.79,-35);grid.material.transparent=true;grid.material.opacity=.45;scene.add(grid);
  for(const x of [-4.5,4.5]) {
    const rail=box(.035,.025,95,materials.blue,scene,x,-1.76,-34,.005);rail.material=new T.MeshBasicMaterial({color:0x245e8e});
  }
  const stationCount=mobile()?4:7;
  for(let i=0;i<stationCount;i++) for(const side of [-1,1]) {
    const rack=new T.Group();rack.position.set(side*7.5,-1.8,-7-i*8);scene.add(rack);
    for(const x of [-1.65,1.65]) for(const z of [-.8,.8])box(.12,4.2,.12,materials.structure,rack,x,2.1,z,.02);
    for(const y of [.35,1.65,2.95]) {
      box(3.5,.1,1.85,materials.structure,rack,0,y,0,.02);
      for(const x of [-1,.1,1.1])box(.85,.88,1.2,materials.crate,rack,x,y+.5,0,.03);
    }
    box(3.1,.025,.02,materials.blue,rack,0,3.92,.87,.005);
    if(i%2===0) {
      const arm=new T.Group();arm.position.set(-side*2.9,0,0);rack.add(arm);
      mesh(new T.CylinderGeometry(.5,.6,.45,16),materials.structure,arm,0,.24,0);
      const lower=box(.34,1.7,.4,materials.amber,arm,0,1.25,0,.1);lower.rotation.z=side*.35;
      mesh(new T.SphereGeometry(.3,16,12),materials.dark,arm,-side*.27,2.02,0);
      const upper=box(1.55,.3,.35,materials.structure,arm,side*.25,2.1,0,.08);upper.rotation.z=-side*.35;
      box(.2,.6,.2,materials.shell,arm,side*.9,1.75,0,.03);
    }
  }
  const gateways=[];
  for(let i=0;i<9;i++) {
    const g=new T.Group();g.position.set(0,-1.8,-4-i*7);scene.add(g);
    for(const side of [-1,1])box(.12,9,.15,materials.structure,g,side*5.4,4.5,0,.02);
    box(10.8,.12,.15,materials.structure,g,0,9,0,.02);
    if(i%2===0)box(5,.025,.02,materials.blue,g,0,8.9,.08,.005);
    gateways.push(g);
  }
  // The portal is an entry metaphor; it does not send commands to machinery.
  const portal=new T.Group();portal.position.set(0,1.6,-31);scene.add(portal);
  const portalRing=ring(3.3,.035,materials.blue,portal,0,0,0);
  ring(3.5,.015,new T.MeshBasicMaterial({color:0x326cd0}),portal,0,0,-.08);
  ring(3.68,.008,new T.MeshBasicMaterial({color:0x2569ba}),portal,0,0,-.2);
  for(let i=0;i<24;i++) {
    const a=i/24*Math.PI*2;
    const dash=box(.025,.14,.06,i%4===0?materials.orange:materials.blue,portal,Math.cos(a)*3.95,Math.sin(a)*3.95,0,.005);dash.rotation.z=a;
  }
  const random=(()=>{let seed=129;return()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};})();
  const particlePositions=new Float32Array((mobile()?480:1000)*3);
  for(let i=0;i<particlePositions.length;i+=3) {particlePositions[i]=(random()-.5)*70;particlePositions[i+1]=random()*30-1;particlePositions[i+2]=-random()*100+10;}
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(particlePositions,3));
  const particles=new T.Points(geometry,new T.PointsMaterial({color:0x80b6df,size:.025,transparent:true,opacity:.6,sizeAttenuation:true}));scene.add(particles);
  const recordTiles=[];
  for(let i=0;i<8;i++) {
    const group=new T.Group();group.position.set((i%2?1:-1)*(3+random()*1.5),random()*2.4,-6-i*3);scene.add(group);
    const panel=box(.95,.65,.035,materials.dark,group,0,0,0,.05);panel.rotation.y=(i%2?-.2:.2);
    for(let line=0;line<3;line++)box(.62-line*.1,.012,.02,materials.blue,group,-line*.04,.13-line*.13,.03,.003);
    recordTiles.push(group);
  }
  let targetProgress=0, progress=0, pointerX=0, pointerY=0, frame=0, lastRender=0;
  const look=new T.Vector3();
  function measure() {
    renderer.setSize(innerWidth,innerHeight,false);
    renderer.setPixelRatio(Math.min(devicePixelRatio,mobile()?1.25:1.6));
    camera.aspect=innerWidth/innerHeight;camera.fov=mobile()?46:43;camera.updateProjectionMatrix();
    targetProgress=T.MathUtils.clamp(scrollY/Math.max(1,document.querySelector('.tour').offsetHeight-innerHeight),0,1);
  }
  const onScroll=()=>{targetProgress=T.MathUtils.clamp(scrollY/Math.max(1,document.querySelector('.tour').offsetHeight-innerHeight),0,1);if(paused)render(performance.now(),true);};
  addEventListener('resize',()=>{measure();if(paused)render(performance.now(),true);});
  addEventListener('scroll',onScroll,{passive:true});
  addEventListener('pointermove',event=>{if(event.pointerType==='mouse'){pointerX=(event.clientX/innerWidth-.5)*2;pointerY=(event.clientY/innerHeight-.5)*2;}},{passive:true});
  function render(now,once=false) {
    if(!once)frame=requestAnimationFrame(render);
    if(document.hidden)return;
    if(!once&&now-lastRender<(mobile()?32:16))return;
    lastRender=now;
    progress=paused?targetProgress:T.MathUtils.lerp(progress,targetProgress,.065);
    const t=paused?0:now*.001;
    const sceneProgress=paused?0:progress;
    const travel=sceneProgress*25;
    const side=mobile()?.45:2.5*Math.cos(sceneProgress*Math.PI*2);
    robot.position.set(side,mobile()?-1.95:-1.5,-travel);
    body.position.y=paused?0:Math.sin(t*1.8)*.065;
    body.rotation.y=mobile()?-.18:-.24+Math.sin(sceneProgress*Math.PI*2)*.3;
    head.rotation.y=paused?0:pointerX*.15;
    head.rotation.x=paused?0:pointerY*.07;
    const blink=!paused&&Math.sin(t*1.1)> .994 ? .15:1;
    leftEye.scale.y=rightEye.scale.y=blink;
    armJoints.forEach(({shoulder,elbow,side:s})=>{
      shoulder.rotation.z=s*(.16+Math.sin(t*.8+s)*.045);
      elbow.rotation.x=-.15;
      if(s===1) {
        shoulder.rotation.z=sceneProgress<.22?-.6+Math.sin(t*1.4)*.12:-.3;
        elbow.rotation.x=-.2;
        elbow.rotation.z=sceneProgress<.22?-.8+Math.sin(t*1.7)*.15:-.35;
      }
    });
    halo.rotation.z=t*.14;halo2.rotation.z=-t*.1;base.rotation.y=t*.2;
    recordTiles.forEach((tile,i)=>{tile.rotation.z=Math.sin(t*.5+i)*.08;tile.position.y=.6+Math.sin(t*.7+i)*.13;});
    portalRing.rotation.z=t*.1;
    particles.rotation.y=paused?0:Math.sin(t*.03)*.025;
    const targetX=mobile()?0:Math.sin(sceneProgress*Math.PI*2)*.1;
    camera.position.set(targetX+(paused?0:pointerX*.12),mobile()?2.1:2.0,9.5-travel);
    look.set(0,mobile()?2.1:.55,-travel-.2);camera.lookAt(look);
    renderer.render(scene,camera);
    if(!sceneReady){document.body.classList.add('three-ready');sceneReady=true;}
  }
  paused=document.body.classList.contains('motion-paused');
  measure();progress=targetProgress;
  window.addEventListener('aisle-motion',event=>{
    paused=event.detail.paused;cancelAnimationFrame(frame);
    if(paused)render(performance.now(),true);else frame=requestAnimationFrame(render);
  });
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();cancelAnimationFrame(frame);document.body.classList.remove('three-ready');});
  document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(frame);if(!document.hidden){if(paused)render(performance.now(),true);else frame=requestAnimationFrame(render);}});
  addEventListener('pagehide',event=>{cancelAnimationFrame(frame);if(!event.persisted)renderer.dispose();});
  addEventListener('pageshow',event=>{if(event.persisted){measure();cancelAnimationFrame(frame);if(paused)render(performance.now(),true);else frame=requestAnimationFrame(render);}});
  if(paused)render(performance.now(),true);else frame=requestAnimationFrame(render);
}
start().catch(() => {
  document.body.classList.add('scene-fallback');
  // The local SVG, complete text, chapter links and product entry remain usable.
});
