export class Scene {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext("2d");
    this.base = document.createElement("canvas");
    this.dark = true;
    this.flash = -Infinity;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
    addEventListener("resize", () => this.build(), { passive: true });
    this.build();
    let last = -Infinity;
    const frame = (t) => {
      requestAnimationFrame(frame);
      if (!document.hidden && t - last > (this.reduced.matches ? 250 : 38)) {
        last = t;
        this.paint(t);
      }
    };
    requestAnimationFrame(frame);
  }

  set(phase) {
    const dark = !["MORNING_REPORT","DAY_DISCUSSION","DAY_VOTING","LAST_WORDS","EXECUTION"].includes(phase);
    if (dark !== this.dark) { this.dark = dark; this.build(); }
  }

  strike() { this.flash = performance.now(); }

  build() {
    if (!this.ctx) return;
    const scale = Math.max(2.4, innerWidth / 480, innerHeight / 380);
    const w = this.c.width = this.base.width = Math.ceil(innerWidth / scale);
    const h = this.c.height = this.base.height = Math.ceil(innerHeight / scale);
    const g = this.base.getContext("2d"), night = this.dark;
    let seed = 7921;
    const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const rect = (color, x, y, a, b) => { g.fillStyle = color; g.fillRect(x|0,y|0,a|0,b|0); };
    const sky = night ? ["#100c21","#17102b","#241331","#391b3d","#54243b"] :
      ["#22132e","#3e233e","#6d3948","#8a4b4a","#a85f4d"];
    sky.forEach((c,i) => rect(c,0,i*h/5,w,Math.ceil(h/5)+1));
    if (night) for (let i=0;i<65;i++) rect(i%5 ? "#655075" : "#b6909d",rand()*w,rand()*h*.68,1,1);
    const radius = Math.max(9,Math.min(32,Math.floor(w*.12),Math.floor(h*.13)));
    const mx = Math.floor(w*.73), my = Math.floor(h*.25);
    for (let y=-radius;y<=radius;y++) {
      const chord = Math.floor(Math.sqrt(radius*radius-y*y));
      const color = night ? y<0 ? "#c65e6e" : "#a74054" : y<1 ? "#dba172" : "#bc7259";
      rect(color,mx-chord,my+y,2*chord+1,1);
    }
    for (let i=0;i<20;i++) {
      const a=rand()*Math.PI*2, r=rand()*radius*.75;
      rect(night?"#963b55":"#ad644d",mx+Math.cos(a)*r,my+Math.sin(a)*r,2+rand()*4,1+rand()*2);
    }
    for (let layer=0;layer<3;layer++) {
      const color = (night?["#331d3f","#22152f","#130e20"]:["#503044","#35213a","#201629"])[layer];
      for (let x=0;x<w;x++) {
        const y=h*(.62+layer*.095)+Math.sin(x/(15+layer*3)+layer)*h*.065+Math.sin(x/6)*h*.018;
        rect(color,x,y,1,h-y+1);
      }
    }
    for (let x=-4;x<w;x+=11+Math.floor(rand()*9)) {
      const y=Math.floor(h*(.85+rand()*.08)), width=8+Math.floor(rand()*10), height=12+Math.floor(rand()*16);
      const roof = x%4 ? Math.floor(width/2) : 3;
      rect("#110c1a",x,y-height,width,height+8);
      for(let j=0;j<roof;j++) rect("#1a1127",x+j,y-height-2-j,width-j*2,2);
      rect("#1a1127",x+2,y-height-roof-4,2,5);
      if (rand()>.2) {
        rect(night?"#c88154":"#d2a66d",x+2,y-height+5,2,3);
        rect(night?"#83504b":"#9d6d61",x+width-4,y-height+5,2,3);
      }
      rect("#090710",x+Math.floor(width/2),y-5,3,7);
    }
    this.motes=Array.from({length:38},()=>[rand()*w,rand()*h,rand(),rand()]);
    this.paint(performance.now());
  }

  paint(t) {
    if (!this.ctx) return;
    const { width:w,height:h }=this.c, g=this.ctx;
    g.drawImage(this.base,0,0);
    const a=this.reduced.matches ? 0 : t/1000;
    for(const [x,y,s,r] of this.motes) {
      const px=Math.floor((x+a*(2+s*3))%w), py=Math.floor(((y-a*(1+s*5))%h+h)%h);
      if (this.dark && py<h*.42) continue;
      g.fillStyle=this.dark ? `rgba(113,240,174,${.12+(1+Math.sin(a*2+x))*.16})` : "#bd7d67aa";
      g.fillRect(px,py,r>.91?2:1,1);
    }
    if (this.dark) for(let i=0;i<18;i++) {
      const x=Math.floor(((i*37+a*(4+i%3))%(w+90))-70);
      const y=Math.floor(h*(.60+(i%5)*.072)+Math.sin(i+a*.6)*3);
      g.fillStyle=i%3 ? "#ae89c31e" : "#8b95bd2c";
      g.fillRect(x,y,35+i%5*8,2+i%3);
      g.fillRect(x+9,y-2,24+i%3*5,2);
    }
    const elapsed=t-this.flash;
    if (!this.reduced.matches && elapsed>=0 && elapsed<380) {
      g.fillStyle=`rgba(222,207,247,${.19*(1-elapsed/380)})`; g.fillRect(0,0,w,h);
      g.fillStyle="#eacffa";
      let x=Math.floor(w*.45);
      for(let y=0;y<h*.39;y+=3) { x+=y%9===0?4:-2; g.fillRect(x,y,3,4); }
    }
  }
}