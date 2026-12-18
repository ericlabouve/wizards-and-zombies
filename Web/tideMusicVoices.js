// Small, dry, mono instruments for one sampler shared by the entire expedition.
// Ringing bodies get inharmonic modes. Sustained tones have a second,
// independently moving voice. Note lengths and swells follow the score.
export function tideVoices(ctx){
  const {PI,exp,min}=Math,rate=16000
  // Interpolate a sine table while building the bank, once on level load.
  const unit=4096/(2*PI),table=Float32Array.from({length:4097},(_,i)=>Math.sin(i/unit))
  const sin=p=>{
    const t=p*unit,j=Math.floor(t),i=j&4095
    return table[i]+(table[i+1]-table[i])*(t-j)
  }
  const voices={}
  let seed=6085
  function sample(name,key,seconds,attack,tone){
    const length=Math.ceil(seconds*rate)
    const buffer=ctx.createBuffer(1,length,rate),out=buffer.getChannelData(0)
    const step=2*PI*440*2**((key-69)/12)/rate
    let dust=0,grain=0
    for(let i=0;i<length;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      dust+=.36*(seed/2147483648-1-dust)
      grain+=.11*(dust-grain)
      out[i]=tone(i/rate,i*step,dust,grain)*min(1,i/21,(length-i)/500)
    }
    voices[name]={key,attack,buffer}
  }

  // Gut harp, bell buoy and two breathing ranks of a hand organ.
  sample('gut',57,2.1,.004,(t,p,dust)=>{
    const bow=p+.27*(1-exp(-30*t)),snap=exp(-9*t)
    return (.485*sin(bow)+.318*sin(bow*1.0037)+.227*sin(2.002*bow))*exp(-2.87*t)
      +(.24*sin(3.013*p)+.169*sin(5.027*p)+.067*sin(7.058*p))*snap
      +.231*dust*exp(-56*t)
  })
  sample('buoy',42,4.6,.041,(t,p)=>
    (.391*sin(p)+.328*sin(1.005*p)+.223*sin(.503*p))*exp(-.96*t)
    +(.172*sin(2.015*p)+.137*sin(2.647*p)+.073*sin(4.103*p))*exp(-2.24*t))
  sample('reed',57,3.3,.091,(t,p,dust,grain)=>{
    const a=p+.127*sin(29*t)+.316*sin(4.53*t),b=p*1.005-.107*sin(32*t)
    return (.32*sin(a)+.24*sin(b)+.163*sin(2*a)+.124*sin(3*b)+.046*sin(5*a)
      +.062*sin(6*b)+.064*grain)*(.84+.126*sin(5.6*t)+.047*sin(31*t))
  })

  // Bowed glass and a low wordless vowel. Slow beating gives the
  // high part its swell even when the note hangs across a bar line.
  sample('glass',69,4.7,.337,(t,p)=>{
    const a=p+.214*sin(4.78*t)+.108*sin(31.7*t)
    return (.341*sin(a)+.218*sin(1.003*p)+.194*sin(2.001*a)+.046*sin(4.003*p)
      +.026*sin(5*a))*(.89-.131*sin(3.87*t))
  })
  sample('vowel',54,5.7,.412,(t,p,dust,grain)=>{
    const a=p+.155*sin(27*t)+.137*sin(4*t),b=p*1.004-.107*sin(32*t)
    return (.28*sin(a)+.167*sin(b)+.152*sin(2*b)+.139*sin(3*a)+.102*sin(3*b)
      +.133*sin(4*a)+.068*sin(5*b)+.055*sin(6*a)+.043*sin(9*b)+.09*grain)
      *(.82+.14*sin(3.51*t)+.031*sin(14*t))
  })

  // Scraped bow, sprung ironwork, pressure piston and the valve exhale.
  sample('wire',42,3.6,.046,(t,p,dust,grain)=>{
    const a=p+.13*sin(32*t),b=p*.994+.132*sin(23*t)
    const bite=.51+.372*exp(-4.8*t)+.104*sin(8.11*t)
    return .42*sin(a)+.147*sin(b)+bite*(.314*sin(2*b)+.221*sin(3*a)
      +.138*sin(4*a)+.125*sin(5*b)+.12*sin(7*a)+.139*grain)
  })
  sample('keel',36,3.72,.176,(t,p,dust,grain)=>{
    const a=p+.061*sin(13*t),b=p*1.007+.196*sin(6.1*t)
    const rasp=.31+.338*sin(2.6*t)+.167*sin(11.78*t)
    return .267*sin(a)+.186*sin(b)+.19*sin(2*a)+.147*sin(3*b)
      +.113*sin(4*b)+rasp*(.089*sin(5*a)+.077*sin(7*b)+.149*grain)
  })
  sample('iron',54,1.4,.004,(t,p,dust)=>
    (.196*sin(p)+.161*sin(p*2.01)+.174*sin(p*3.091)+.11*sin(4.37*p))*exp(-7.16*t)
    +(.281*sin(5.74*p)+.131*sin(7.39*p)+.122*sin(11.16*p)+.89*dust)*exp(-22*t))
  sample('press',33,1.17,.006,(t,p,dust,grain)=>{
    const f=p+8.21*(1-exp(-25*t))
    return (.71*sin(f)+.29*sin(2.013*f)+.238*sin(f*1.48)+1.44*grain)*exp(-4.67*t)
      +.322*dust*exp(-34*t)
  })
  sample('air',60,.45,.011,(t,p,dust,grain)=>
    (1.12*(dust-grain)+.054*sin(p*1.57))*exp(-11*t))
  // A small string desk. Three players have independent vibrato rates,
  // bow changes and tuning. Let the treble player's first attack bloom.
  sample('strings',60,5.3,.184,(t,p,dust,grain)=>{
    const a=p*.997+.215*sin(t*28.9)+.22*sin(5.7*t)
    const b=p*1.003+.252*sin(t*33.6)+.12*sin(8.3*t)
    const c=p+.23*sin(t*31.1)+.043*sin(9.7*t)
    const arch=.83+.14*sin(3.61*t)+.07*sin(7.91*t)
    return arch*(.241*sin(a)+.176*sin(2*a)+.085*sin(3*a)+.053*sin(6*a)
      +.257*sin(b)+.113*sin(2*b)+.118*sin(3*b)+.072*sin(4*b)
      +.184*sin(c)+.091*sin(2*c)+.053*sin(5*c)+.035*sin(9*c)
      +grain*(.125+.177*exp(-8*t)))
  })
  // Stopped brass opens into a pair of broad horns. The upper harmonics
  // arrive first and fall back as the two fundamentals settle.
  sample('horn',51,3.85,.058,(t,p,dust,grain)=>{
    const a=p+.126*sin(26*t)-.74*(1-exp(-13*t)),b=p*1.003+.09*sin(21.7*t)
    const bark=.34+.66*exp(-4.7*t)
    return (.381*sin(a)+.228*sin(b)+.207*sin(a*2)+.149*sin(b*2)
      +bark*(.185*sin(a*3)+.154*sin(b*4)+.124*sin(a*5)+.085*sin(b*7)+.056*grain))
      *(.9+.076*sin(t*5.4))
  })
  sample('hammer',65,3.52,.003,(t,p,dust)=>{
    const a=p+.093*(1-exp(-80*t))
    return (.31*sin(a)+.34*sin(p*1.004)+.155*sin(2.006*a))*exp(-1.84*t)
      +(.154*sin(p*3.012)+.132*sin(p*4.036)+.101*sin(p*6.14))*exp(-7.5*t)
      +.58*dust*exp(-96*t)
  })
  // A stretched hide with a second, fingers-on-the-rim articulation.
  sample('hide',38,1.9,.004,(t,p,dust,grain)=>{
    const a=p+5.78*(1-exp(-37*t))
    return (.714*sin(a)+.217*sin(1.52*a)+.162*sin(2.13*a))*exp(-5.9*t)
      +(1.28*grain+.587*dust+.2*sin(3.9*p))*exp(-15*t)
  })
  sample('rim',53,.68,.002,(t,p,dust,grain)=>
    (.443*sin(p)+.301*sin(p*1.593)+.217*sin(p*2.17)+1.3*(dust-grain))*exp(-17*t)
    +.149*sin(p*4.61)*exp(-37*t))
  return voices
}
