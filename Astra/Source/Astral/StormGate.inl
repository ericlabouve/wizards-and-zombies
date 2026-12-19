// The plates of the reliquary astrolabe fracture into two currents.
// Leave a hollow in the spiral. The silhouette crossing it is the reveal.
void SkyPortalAt(FVector center,float radius,int school){
    if(radius<.005f)return;
    const float time=Sky.age*(ReduceMotion?.36f:1.f);
    const bool breach=school<0;
    const auto schoolDye=FlightPigment(breach?3:school);
    const auto outer=breach?FLinearColor(.86f,.19f,.043f):FLinearColor(.12f,.83f,.94f);
    // Spin in local XY, then tilt the whole aperture toward the lens.
    const auto axis=Rotary(90)*Rotary(0,24*time);
    const float size=radius*1.71f;
    Emit("RDoorway",center,axis,size*.96f);
    Emit("RArmillary",center,axis,size);
    const int petals=breach?9:6,steps=Fast?12:21;
    for(int i=0;i<petals;i++){
        const float spin=time*1.63f+i*2*PI/petals;
        const auto hue=i%3?schoolDye:outer;
        const FLinearColor clear(hue.R,hue.G,hue.B,0);
        for(int k=0;k<=steps;k++){
            const float u=float(k)/steps;
            const float a=spin+u*(2.35f+.21f*FMath::Sin(spin*3));
            const FVector radial(0,FMath::Cos(a),FMath::Sin(a));
            const FVector here=center+(FVector(-.098f-.067f*u,0,0)+radial*(.925f-.89f*u*u))*size;
            const float pulse=FMath::Sin(u*PI);
            const FVector edge=radial*size*(.027+.137*pulse)*(.41f+.59f*(1-u));
            const FLinearColor tint(hue.R,hue.G,hue.B,(.22f+.54f*FMath::Cos(u*1.3f))*FMath::Sqrt(pulse>0?pulse:0.f));
            Plasma.Vertex(here-edge,clear);Plasma.Vertex(here,tint);Plasma.Vertex(here+edge,clear);
            if(k)Plasma.Row(3);
        }
        for(int j=0;j<(Fast?1:2);j++){
            const float a=spin-2.72f*time+j*PI/petals;
            const float d=size*(1.041f+.084f*FMath::Sin(time*3+i*4.7f+j));
            const FVector radial(0,FMath::Cos(a),FMath::Sin(a));
            const auto q=FRotationMatrix::MakeFromZ(radial).Rotator().Quaternion();
            Emit(i%2?"RAmethyst":breach?"RScarlet":"RJade",center+radial*d,q,size*(j?.039f:.078f));
        }
    }
}

void VyrArrival(){
    const auto v=FStormMotion::call(Sky.age);
    const auto rift=BlackFoot+FVector(3.86,1.45,6.49);
    const auto rider=BlackFoot+FVector(8.4*v.depart,-16.7*v.depart,3.68*v.depart);
    const float bank=FMath::Sin(v.depart*PI);
    DrawUnicorn(rider,FRotator(7+12*bank,-36*bank,-23*bank),true,1,Sky.age*6.6f,Sky.age*9);
    const V glare=Forward(180+129*FMath::SmoothStep(.82f,2.32f,Sky.age));
    DrawAster({float(rider.Y),float(-rider.X)},glare,1.05f,0,v.cast,0,0,0,0,float(rider.Z)+.68f);
    if(v.open>.003f)SkyPortalAt(rift,v.open*2.94f,-1);
    if(v.cast>.01f){
        const auto left=AsterSpark;
        for(int s:{-1,1})SkyCurl(left,rift,v.cast*.28f,.019f,3.71f*v.open,
            4*Sky.age+PI*s*.5f,5.2f,s<0?3:1,v.cast*.96f);
    }
    if(v.reach>.003f){
        // Send the snout out first. Vyr unfurls through the tear and banks
        // underneath it onto the centre of the track, always facing the riders.
        const auto mark=BlackFoot+FVector(0,0,1.5+.4*FMath::Cos(Time*3));
        const auto launch=rift+FVector(.54,0,0);
        const float swoop=FMath::Sin(PI*v.pass);
        const auto anchor=FMath::Lerp(launch,mark,v.pass)+FVector(-2.13*swoop,-.75*swoop,.42*swoop);
        const float roll=FMath::Sin(Time*1.2f)*11-14*swoop;
        DrawSkyDragon(anchor,FRotator(-7-17*swoop,180-9*swoop,roll),v.reach*1.56f,0,v.roar);
    }
}
