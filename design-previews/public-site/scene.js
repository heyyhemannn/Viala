// Orthographic shelf study. All dimensions and batch locations are illustrative.
(() => {
  const canvas = document.querySelector('#shelf');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const bays = [
    { id: 'A-17', batch: '1042', days: 32, packs: 24, color: '#ec7852', message: 'Review window' },
    { id: 'B-08', batch: '2088', days: 94, packs: 18, color: '#597ac2', message: 'Routine review' },
    { id: 'C-03', batch: '3015', days: 12, packs: 8, color: '#d6a644', message: 'Review window' }
  ];
  let angle = -0.48, selected = 0, drag = null, points = [];
  const readout = document.querySelector('#readout');
  const controls = [...document.querySelectorAll('[data-bay]')];
  function select(i) {
    selected = i;
    controls.forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)));
    const b = bays[i];
    readout.textContent = 'Batch '+b.batch+' · '+b.packs+' packs · '+b.days+' days to expiry';
    draw();
  }
  const tint = (hex, v) => {
    const n=parseInt(hex.slice(1),16);
    return 'rgb('+[16,8,0].map(s=>Math.max(0,Math.min(255,((n>>s)&255)+v))).join(',')+')';
  };
  function draw() {
    const {width:w,height:h}=canvas.getBoundingClientRect();
    if (!w || !h) return;
    const ratio=Math.min(devicePixelRatio || 1,2);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const scale=Math.min(w/405,h/310);
    const sin=Math.sin(angle),cos=Math.cos(angle), pitch=.35;
    const project=([x,y,z])=>[w*.5+scale*(x*cos-z*sin),h*.89+scale*((x*sin+z*cos)*pitch-y*.94)];
    const faces=[];
    let layer=0;
    function face(vertices,color,edge,offset=0) {
      const depth=vertices.reduce((a,[x,y,z])=>a+x*sin+z*cos+y*pitch,0)/vertices.length;
      faces.push({vertices,color,edge,layer,depth:depth+offset});
    }
    function box(x,y,z,a,b,c,color,edge='rgba(27,42,82,.15)') {
      const X=x+a,Y=y+b,Z=z+c;
      face([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],tint(color,20),edge);
      face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],color,edge);
      if(sin<0) face([[x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z]],tint(color,-22),edge);
      else face([[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]],tint(color,-22),edge);
    }
    function pack(x,y,z,width,height,depth,c,marked) {
      box(x,y,z,width,height,depth,'#f5f0df');
      const front=z+depth+.18;
      const stripe=(y0,y1,col,x0=x,x1=x+width)=>face([[x0,y0,front],[x1,y0,front],[x1,y1,front],[x0,y1,front]],col,null,.15);
      stripe(y+height*.48,y+height*.93,c);
      stripe(y+height*.24,y+height*.32,'#76818a',x+3,x+width*.73);
      stripe(y+height*.13,y+height*.18,'#b4b2ad',x+3,x+width*.55);
      for(const k of [0,2,3,5,8])stripe(y+2,y+5,'#404957',x+2+k,x+2.7+k);
      if(marked) stripe(y+height*.02,y+height*.1,'#e9895d');
    }
    ctx.clearRect(0,0,w,h);
    ctx.save();ctx.translate(w*.5,h*.83);ctx.scale(scale,scale*.32);
    const shadow=ctx.createRadialGradient(0,0,10,0,0,175);shadow.addColorStop(0,'rgba(47,44,82,.31)');shadow.addColorStop(1,'rgba(47,44,82,0)');
    ctx.fillStyle=shadow;ctx.beginPath();ctx.ellipse(0,0,220,120,0,0,Math.PI*2);ctx.fill();ctx.restore();
    // Plinth, back panel, warm white uprights, shelf lips and shelf-index strips.
    box(-165,0,-44,330,17,92,'#a5aec2');
    layer=1;box(-159,17,-40,318,225,7,'#c5c8dc');
    const near=sin<0?-163:157, far=sin<0?157:-163;
    layer=2;box(far,14,-42,7,235,89,'#bcc8d8');
    [20,95,170,243].forEach((y,r)=>{
      layer=3+r*2;
      box(-164,y,-44,328,6,95,'#e5e8ef');
      box(-163,y,51,326,3,2,'#8592ae');
    });
    const colors=['#617fb9','#a7b7db','#baceb5','#d69b90','#a9a2c7'];
    const hotspots=[];
    for(let r=0;r<3;r++)for(let c=0;c<7;c++){
      layer=4+r*2;
      const x=-148+c*43,y=26+r*75,z=5;
      const index=(r===1&&c===1)?0:(r===2&&c===4)?1:(r===0&&c===5)?2:-1;
      const color=index>=0?bays[index].color:colors[(r*4+c*2)%colors.length];
      const ht=32+((r*3+c)%4)*6;
      for(let k=0;k<2;k++){
        const tall=ht-(k*4);
        pack(x+k*18,y,z+2*k,16,tall,25,color,index===selected);
      }
      if(index>=0)hotspots[index]=project([x+15,y+ht+2,34]);
    }
    layer=12;box(near,14,-42,7,235,89,'#b9c6d6');
    faces.sort((a,b)=>a.layer-b.layer || a.depth-b.depth);
    for(const f of faces){
      ctx.beginPath();f.vertices.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)));ctx.closePath();
      ctx.fillStyle=f.color;ctx.fill();if(f.edge){ctx.strokeStyle=f.edge;ctx.lineWidth=.6*scale;ctx.stroke();}
    }
    points=hotspots;
    hotspots.forEach(([x,y],i)=>{
      const active=i===selected;ctx.beginPath();ctx.arc(x,y,active?9:5,0,Math.PI*2);ctx.fillStyle=active?'#e7673a':'#fff';ctx.fill();ctx.lineWidth=active?2:1.5;ctx.strokeStyle=active?'#fff':'#36455d';ctx.stroke();
      if(active){const tag=bays[i].id, tx=x+12, ty=y-29;ctx.fillStyle='#1e2638';ctx.fillRect(tx,ty,48,22);ctx.fillStyle='#fff';ctx.font='11px monospace';ctx.fillText(tag,tx+9,ty+15);}
    });
  }
  controls.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
  const rotate=n=>{angle=Math.max(-.85,Math.min(.70,angle+n));draw()};
  document.querySelector('#left').onclick=()=>rotate(-.15);
  document.querySelector('#right').onclick=()=>rotate(.15);
  document.querySelector('#reset').onclick=()=>{angle=-.48;draw()};
  canvas.onpointerdown=e=>{drag={x:e.clientX,start:e.clientX};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(drag){rotate((e.clientX-drag.x)*.008);drag.x=e.clientX}};
  canvas.onpointerup=e=>{if(drag && Math.abs(e.clientX-drag.start)<5){const r=canvas.getBoundingClientRect();const i=points.findIndex(([x,y])=>Math.hypot(e.clientX-r.left-x,e.clientY-r.top-y)<18);if(i>=0)select(i);}drag=null};
  canvas.onpointercancel=()=>{drag=null};new ResizeObserver(draw).observe(canvas);select(0);
})();
