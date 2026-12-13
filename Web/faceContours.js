// Coordinates are in the front atlas, relative to the midpoint of the pupils.
// Heights below are millimetres, so a lip or eyelid can be adjusted separately
// from the overall scale of the model.
const faces = [
  {eye:11.75, tilt:-.25, nx:-.45, ny:11.85, mx:-.55, my:21.75, chin:33.25,
    nose:19, wing:3.45, mouth:9, lip:1, brow:5.2, cheek:9.6},
  {eye:11.65, tilt:.10, nx:.55, ny:12.2, mx:-.15, my:24, chin:36.6,
    nose:22, wing:3.9, mouth:9.5, lip:.82, brow:7.4, cheek:10.0},
  {eye:11.65, tilt:-.15, nx:-1.35, ny:11.55, mx:-1.95, my:21.25, chin:33.75,
    nose:18, wing:3.9, mouth:10, lip:1.16, brow:5.3, cheek:8.8},
  {eye:11.6, tilt:-.15, nx:.3, ny:12.45, mx:-.6, my:22.45, chin:33.25,
    nose:18, wing:3.45, mouth:9, lip:.94, brow:5.8, cheek:8.5},
  {eye:11.15, tilt:-.05, nx:.35, ny:13.65, mx:.15, my:23.95, chin:38.25,
    nose:24, wing:3.64, mouth:9.35, lip:.68, brow:7.6, cheek:11.2}
]

const square = a => a*a
const bell = (x,w) => Math.exp(-square(x/w))
const oval = (x,y,w,h) => Math.exp(-square(x/w)-square(y/h))
function ramp(x,lo,hi) {
  const t = Math.max(0,Math.min(1,(x-lo)/(hi-lo)))
  return t*t*(3-2*t)
}

function orbit(f,u,v,age) {
  // u runs outwards from each pupil. One continuous brow ledge wraps over
  // the socket and recedes at the temple.
  const brow = v+5-.027*square(u-2)
  let z = f.brow*oval(u+.45,brow,8.6,3.2)
  z -= 9.4*oval(u+.9,v-.25,8.2,4.7)
  z += 5.1*oval(u,v,5.1,3.2)
  const q = u/5.4, span = q*q
  if (span < 1) {
    // Blend the rim into both corners before it reaches the tear ducts.
    const h = Math.sqrt(1-span)
    const curve = h*(.67+.33*h)
    const taper = 1-ramp(span,.21,1)
    // Follow the canthus tilt and asymmetry of the open cornea.
    const tilt = (.13*age-.24)*q+.17*ramp(-q,.5,1)
    const upper = v-tilt+curve*(1.85-.27*age-.27*q)
    const lower = v-tilt-curve*(1.59-.12*age+.18*q)
    z += taper*(1.65*bell(upper+.18,.86)-1.18*bell(upper+1.42-.48*age+.22*q,.9)
               +1.24*bell(lower-.22,.93))
  }
  // The hollow under the lower lid slopes down to meet the cheekbone.
  z -= 1.6*oval(u+.8,v-4.4-.23*u,6.2,1.8)
  if (age) {
    z += 1.95*oval(u,v-3.25-.12*u,5.7,1.32)
    z -= 1.2*oval(u,v-5.24+.052*u*u,6.4,1.25)
    z += 2.85*oval(u+4.8,v+3.95-.18*u,4.4,2.15)
  }
  z += f.cheek*oval(u-2.55,v-9.2+.2*u,10.1,6.9)
  z += 1.88*oval(u-.36,v-9.2+.4*u,7.75,4.35)
  z -= 2.3*oval(u-4.2,v-17.1+.53*u,6.76,4.82)
  return z
}

function nose(f,x,y) {
  const t = ramp(y,-3,f.ny)
  const u = x-f.nx*t, v = y-f.ny
  // A long bridge joins the glabella to a rounded tip. The underside
  // turns back more quickly than the dorsal plane rises.
  const width = f.wing/3.45
  const bridge = (.24+.61*ramp(y,-3,f.ny+1.45))*ramp(y,-10,-1)
  let z = f.nose*bridge*(1-ramp(v,-1.04,4.13))*bell(u,(4.1-.58*t)*width)
  z += .29*f.nose*oval(u,v+.38,3.4*width,3.85)
  z += 2.6*oval(u,v-1.84,1.31,1.73)
  // Alar cartilage and the two recessed nares. Their outer corners tilt up.
  const a = Math.abs(u)-f.wing
  z += 5.8*oval(a-.83,v-.59,2.03,2.16)
  z -= 3.1*oval(a,v-1.85+.23*a,1.28,.75)
  z -= 1.15*oval(a-2.69,v-.4,1.04,1.7)
  return z
}

function lips(f,x,y) {
  const u = x-f.mx, v = y-f.my
  const a = Math.abs(u)
  const span = u/f.mouth
  const seam = v-.38*bell(u,2)+.38-.45*square(u/9)
  const taper = 1-ramp(Math.abs(span),.37,1.04)
  // Paired upper lobes, a smaller central tubercle and a fuller lower lip.
  const bow = bell(u-2.35,1.94)+bell(u+2.35,1.94)
  const thickness = (.5+.5*f.lip)*(1-.5*Math.min(1,span*span))
  const upper = (3.69+.86*bow)*bell(seam/thickness+1.05+.35*bow,1.38)
  const lower = 4.26*bell(seam/thickness-1.7,1.48)*bell(span,1)
  const z = f.lip*taper*(upper+lower-2.64*bell(seam,.61))
  return z-1.75*oval(a-f.mouth+.38,v,1.56,1.36)
          -1.9*oval(u,v-4.53,6.32,1.5)
}

export function facialRelief(id,x,y) {
  const f = faces[id]
  const elder = id===1||id===4
  let z = 4.8*oval(x,y+11,18.7,11.5)
  z += 2.1*oval(x,y+4.3,5.1,3.5)
  z += orbit(f,x-f.eye,y-f.tilt,+elder)+orbit(f,-x-f.eye,y+f.tilt,+elder)
  z += nose(f,x,y)

  // Project the upper jaw as a whole. Draw the philtrum down from the
  // columella and let each nasolabial fold sweep towards a mouth corner.
  const u = x-f.mx, v = y-f.my
  z += 10.8*oval(u,v+1.88,11.7,9.35)
  if (id===2) z += 2.86*oval(u,v-1.5,12.5,11.2)
  const t = ramp(y,f.ny+1,f.my+3.5)
  const groove = x-(f.nx+(f.mx-f.nx)*t)
  const ridge = 1.4+.38*t
  z += 1.32*(bell(groove-ridge,1.08)+bell(groove+ridge,1.08))*bell(v+4.26,2.85)
  z -= .64*oval(groove,v+4.3,1.1,2.86)
  const fold = Math.abs(groove)-f.wing-2.25-5.3*(2*t-t*t)
  z -= (elder ? 2.25 : .96)*bell(fold,1.52)*4*t*(1-t)
  z += lips(f,x,y)

  // A rounded chin below the labiomental fold and a gentle turn away
  // from the jawline into the surrounding hair or hood.
  z += (elder ? 10.9 : 12.5)*oval(u,y-f.chin+3.35,8.7,5.78)
  z -= 4.6*oval(Math.abs(u)-17+.36*v,v-5.2,7.7,7.3)
  z -= 5.9*oval(u,y-f.chin-3.9,13.3,3.95)
  if (id===4) {
    // Aster's temples taper into the cheek hollows. Leave a narrow
    // arch under the canthus and a sharp crease either side of the nose.
    const a=Math.abs(x)
    z -= 3.45*oval(a-19,y+1,4.8,8.4)
    z -= 5.67*oval(a-15.9,y-17+.46*(a-15),5.75,5.6)
    z += 2.82*oval(a-15.4,y-7.4+.48*(a-14),6.15,2.08)
    z -= 1.73*oval(a-2.1+.2*(y+7),y+6.2,.77,3.63)
    z -= 1.05*oval(a-7.6-.5*(y-17),y-18,1.4,5.5)
    z += 10.4*oval(u,v-3.7,14.6,8.2)
    z += 3.4*oval(u,y-f.chin+1.1,9.9,5.5)
  } else if (elder) {
    // The beard fills out the narrow lower scan and supports the swept locks.
    z += 13.95*oval(u,v-1.95,16.3,7.7)
    z += 4.78*oval(u,y-f.chin+.35,14.4,6.7)
    z += 2.45*oval(u,v+2.85,10.8,2.8)
  }
  return .001*z
}
