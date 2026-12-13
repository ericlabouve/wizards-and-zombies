// Keep each wizard's controller seat when its partner is disconnected.
export function createControllerSeats(){
  const seats=[null,null],available=[]
  return {
    available,seats,
    poll(){
      available.length=0
      let pads
      try{pads=navigator.getGamepads?.()}catch{}
      if(pads)for(const pad of pads)if(pad?.connected!==false&&pad?.mapping==='standard')available.push(pad)
      for(let i=0;i<2;i++)if(seats[i])seats[i]=available.find(p=>p.index===seats[i].index)||null
      for(const pad of available){
        if(seats.includes(pad))continue
        const empty=seats.indexOf(null)
        if(empty>=0)seats[empty]=pad
      }
    }
  }
}
