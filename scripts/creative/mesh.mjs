/** Local mesh preview. Right-handed coordinates, Y up. Same indexed geometry goes to Blender. */
export const meshes = {};
const pow=(v,e)=>Math.sign(v)*Math.abs(v)**e;
export function mesh(kind){
  if(meshes[kind]) return meshes[kind];
  const [m,n,a,b] = {ball:[20,12,1,1],soft:[24,16,.34,.34],box:[12,8,.12,.12],
    disk:[24,8,.12,1],facet:[12,8,1,1],cap:[20,12,.55,1]}[kind];
  const points=[], faces=[];
  for(let i=0;i<=n;i++) for(let j=0;j<m;j++){
    const u=Math.PI*(i/n-.5),v=2*Math.PI*j/m;
    const c=t=>Math.abs(t)<1e-8?0:t;
    const r=pow(c(Math.cos(u)),a);
    points.push([r*pow(c(Math.cos(v)),b),pow(c(Math.sin(u)),a),r*pow(c(Math.sin(v)),b)]);
    if(i<n){
      const k=i*m+j,l=i*m+(j+1)%m;
      if(i) faces.push([k,k+m,l]);
      if(i<n-1) faces.push([l,k+m,l+m]);
    }
  }
  return meshes[kind]={points,faces};
}
export function local([x,y,z],[a,b,c]){
  const X=Math.cos(a),Y=Math.cos(b),Z=Math.cos(c),u=Math.sin(a),v=Math.sin(b),w=Math.sin(c);
  return [Z*Y,Z*v*u-w*X,Z*v*X+w*u,x,w*Y,w*v*u+Z*X,w*v*X-Z*u,y,-v,Y*u,Y*X,z];
}
const mul=(a,b)=>a.map((_,i)=>{
  const k=i&3,j=i-k;
  return a[j]*b[k]+a[j+1]*b[k+4]+a[j+2]*b[k+8]+(k===3?a[j+3]:0);
});
export function render({nodes,camera,background},width,height,transparent=false){
  const rgb=Buffer.alloc(width*height*3),depth=new Float32Array(width*height);
  const [cx,cy,cz,fov]=camera, F=height/(2*Math.tan(fov*Math.PI/360));
  if(!transparent)for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    let i=(y*width+x)*3;
    const r=Math.exp(-((x/width-.5)**2*4+(y/height-.47)**2*6));
    for(let k=0;k<3;k++)rgb[i+k]=background[k]+background[k+3]*r;
  }
  const world={};
  for(const node of nodes){
    const {id,parent,p,r,s,color,kind,glow}=node;
    const L=local(p,r), T=world[id]=parent?mul(world[parent],L):L;
    if(!kind)continue;
    const [sx,sy,sz]=s;
    const rad=Math.max(...s)*1.8;
    if(cz-T[11]<=0 || Math.abs(T[3]-cx)-rad>(cz-T[11]+rad)*width/(2*F))continue;
    const {points,faces}=mesh(kind);
    const pts=points.map(([x,y,z])=>{
      x*=sx;y*=sy;z*=sz;
      const d=1/(cz-(T[8]*x+T[9]*y+T[10]*z+T[11]));
      return [width/2+F*d*(T[0]*x+T[1]*y+T[2]*z+T[3]-cx),
        height/2-F*d*(T[4]*x+T[5]*y+T[6]*z+T[7]-cy),d];
    });
    const col=parseInt(color,16),R=col>>16,G=(col>>8)&255,B=col&255;
    for(const [i,j,k] of faces){
      const [x,y,z]=pts[i],[x1,y1,z1]=pts[j],[x2,y2,z2]=pts[k];
      const a=x1-x,b=y1-y,c=x2-x,e=y2-y,det=a*e-b*c;
      if(det>=-1e-6||Math.min(z,z1,z2)<=0)continue;
      const left=Math.max(0,Math.ceil(Math.min(x,x1,x2))),right=Math.min(width-1,Math.floor(Math.max(x,x1,x2))),
        top=Math.max(0,Math.ceil(Math.min(y,y1,y2))),bottom=Math.min(height-1,Math.floor(Math.max(y,y1,y2)));
      if(left>right||top>bottom)continue;
      const A=points[i],D=points[j],E=points[k];
      const l=(D[0]-A[0])*sx,m=(D[1]-A[1])*sy,n=(D[2]-A[2])*sz,
        o=(E[0]-A[0])*sx,p=(E[1]-A[1])*sy,q=(E[2]-A[2])*sz;
      const U=m*q-n*p,V=n*o-l*q,W=l*p-m*o,h=1/Math.hypot(U,V,W);
      const nx=(T[0]*U+T[1]*V+T[2]*W)*h,ny=(T[4]*U+T[5]*V+T[6]*W)*h,
        nz=(T[8]*U+T[9]*V+T[10]*W)*h;
      const key=Math.max(0,-.48*nx+.72*ny+.50*nz);
      const rim=Math.max(0,.84*nx+.47*ny-.3*nz)**3;
      const sheen=28*Math.max(0,-.3*nx+.42*ny+.85*nz)**12;
      const v=.51+.61*key+.1*ny;
      const red=glow?R:Math.min(255,R*v+rim*132+sheen+6);
      const green=glow?G:Math.min(255,G*v+rim*71+sheen+4);
      const blue=glow?B:Math.min(255,B*(v+.07)+rim*43+sheen+14);
      for(let yy=top;yy<=bottom;yy++)for(let xx=left;xx<=right;xx++){
        const u=((xx-x)*e-(yy-y)*c)/det,vv=((yy-y)*a-(xx-x)*b)/det;
        if(u<0||vv<0||u+vv>1)continue;
        const d=z+(z1-z)*u+(z2-z)*vv,t=yy*width+xx;
        if(d>depth[t]){
          depth[t]=d;rgb[3*t]=red;rgb[3*t+1]=green;rgb[3*t+2]=blue;
        }
      }
    }
  }
  if(!transparent)return rgb;
  // Coverage comes from mesh depth. Black details never become transparent.
  const rgba=Buffer.alloc(width*height*4);
  for(let i=0;i<depth.length;i++)if(depth[i]){
    rgba[i*4]=rgb[i*3];rgba[i*4+1]=rgb[i*3+1];rgba[i*4+2]=rgb[i*3+2];rgba[i*4+3]=255;
  }
  return rgba;
}
