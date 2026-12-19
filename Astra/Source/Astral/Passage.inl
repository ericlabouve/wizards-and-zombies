// Travel shots live in a separate coordinate frame. Keep the actual party,
// spells, dropped loot and collision map intact until the landing tick.
bool Passage()const{return G.descending()&&G.crossing.destination>=1&&G.crossing.destination<=3;}
int PassageShot()const{
    const int beats=G.crossing.destination==2?3:2;
    return FMath::Clamp(int(Transit()*beats),0,beats-1);
}
static float Ramp(float a,float b,float t){
    const float u=FMath::Clamp((t-a)/(b-a),0.f,1.f);
    return u*u*(3-2*u);
}
FVector PassageRider(int i)const{
    int rank=(i-Seat+G.partySize())%G.partySize();
    const float t=Transit();
    if(G.crossing.destination==1){
        const float angle=2*PI*rank/G.partySize()+.32f+.38f*t;
        return FVector(-1.83*FMath::Cos(angle),1.83*FMath::Sin(angle),.04);
    }
    const float wave=FMath::Sin(t*28.f+rank*.84f);
    return FVector(rank==3?5:rank?-.55:0,rank==3?1.9:rank==2?4.8:rank==1?-4.8:0,
                   .34*wave+(rank?.68:0)+.4*FMath::Sin(t*14.f+rank));
}
void ClockVessel(FVector loc,float size,float split,float angle){
    for(int side:{-1,1}){
        const FVector center=loc+FVector(side*split*2,side*split*7,-split*side)*size;
        const FRotator spin(6.f+side*24.f*split,side==1?0:180,split*39.f);
        Put("VClock",center,spin,FVector(size));
        Put("VClockFire",center,spin,FVector(size));
        const FVector bearing=center+FVector(0,side*6.6,1)*size;
        Put("SWheel",bearing,FRotator(12,90+side*(23+split*62),angle*side),FVector(size*8.4));
        if(split>0)for(int k=0;k<32;k++){
            const float f=FMath::Frac(.2f*angle/18.f+.618f*k);
            const FVector origin=center+FVector(FMath::Cos(k*7.3f)*7.,side*1.2,-2.7)*size;
            const FVector end=origin+FVector(-3*f,side*f*.8,12*f*f)*size;
            Put(Gems(k%3?1:5),end,FRotator(0,0,side*13),FVector(.26,.26,1.4)*size*(1-f)*split);
        }
    }
    if(split==0){
        Put("SWheel",loc+FVector(0,0,1.7),FRotator(82,angle,0),FVector(12*size));
        for(int i=0;i<4;i++)Band(loc-FVector(0,0,(5.55+i*.45)*size),(2.2f-.34f*i)*size,5);
        Put(Gems(5),loc-FVector(0,0,5.85*size),FRotator::ZeroRotator,FVector(.92,.92,2.1)*size);
    }
}
// Concentric moving sheets of water, in the bell well and the updraft.
void Cataract(float travel,float intensity){
    if(intensity<.01f)return;
    for(int i=0;i<=28;i++){
        const float z=2.1f*(i-14);
        const float plume=z*.37f-travel;
        for(int j=0;j<=80;j++){
            const float a=j*PI/40;
            const float wave=FMath::Sin(5*a+plume)+.49f*FMath::Sin(13*a-2*plume);
            const float r=10+.015f*z*z+wave;
            const float glint=.5f+.5f*FMath::Cos(8*a+.22f*z+.44f*wave-travel*.45f);
            SeaSurface.Vertex(FVector(r*FMath::Cos(a),r*FMath::Sin(a),z),
                 FLinearColor(.026f+.26f*glint,.31f+.51f*glint,.53f+.42f*glint,(.22f+.48f*glint)*intensity));
        }
        if(i)SeaSurface.Row(81);
    }
}
void PassageSet(){
    const int zone=G.crossing.destination,shot=PassageShot();
    const float t=Transit(),u=t*G.crossingDuration();
    const bool underwater=(zone==1&&t>.12f)||(zone==2&&shot==0);
    const float wet=zone==1?Ramp(.09f,.19f,t):zone==2?1-Ramp(.255f,.385f,t):0.f;
    Put(underwater?"SVault1":zone==2?"SVault2":"SVault3",FVector::ZeroVector);
    Put(underwater?"SCorona1":zone==2?"SCorona2":"SCorona3",FVector::ZeroVector);
    if(underwater){
        const float shift=zone==1?-38+72*t:29-225*t;
        Put("SBastion1",FVector(0,0,shift));
        Put("STorus",FVector(0,0,shift-34),FRotator(0,u*4,0),FVector(.3));
    }
    if(zone==1){
        if(t<.2f){
            Put("SSurf0",FVector(0,0,-13+94*t));
            Put("SBelfry",FVector(12,13,-8+94*t),FRotator(0,135,0));
        }
        Put("VBell",FVector::ZeroVector);Put("VChime",FVector::ZeroVector);
        for(int j=0;j<54;j++){
            const float h=.94f+j*.61f;
            Put("CLink",FVector(0,.024*FMath::Sin(u*3+h)*h,h),FRotator(90,j%2?60:-30,0),FVector(4.2));
        }
        for(int i=0;i<8;i++){
            const float a=i*2.4f;
            Put("SFossil",FVector(19*FMath::Cos(a),19*FMath::Sin(a),-38+i*7+36*t),FRotator(0,i*117,0));
        }
    }else if(zone==2){
        const float fly=Ramp(.33f,1,t);
        ClockVessel(FVector(62-42*fly,0,17-21*fly),1.85f,0,u*16);
        // Open sky below the ship. The arena apron belongs only on deck.
    }else{
        ClockVessel(FVector(23+9*t,0,6-21*t),1.43f,.2f+1.72f*Ramp(0,.78f,t),u*30);
        Put("SSurf3",FVector(0,0,-63+57*t));
        Put("SFloor3",FVector(0,0,-60+56*t));
        Put("SLine3",FVector(0,0,-60+56*t));
    }
    // A perforated sheet of foam sweeps past the riders before the
    // reveal. The side plumes peel back, leaving the flight lane clear.
    if(zone==2&&shot>0&&t<.78f){
        const float drop=Ramp(.36f,.69f,t);
        const float fade=1-Ramp(.55f,.78f,t);
        for(int side:{-1,1}){
            for(int k=0;k<=32;k++){
                const float y=k/32.f;

                for(int j=0;j<=112;j++){
                    const float x=(j-56)*.68f;
                    const float drift=x+.52f*side+2.8f*u;
                    const float crest=FMath::Sin(.46f*drift)+.54f*FMath::Sin(1.15f*drift+side*u)
                        +.34f*FMath::Cos(2.6f*x+3*u+.9f*side);
                    const float curl=FMath::Sin(x*1.72f+y*7+u*3+side);
                    const float lace=FMath::Cos(x*3.76f+y*21-u*5+crest*3);
                    const float fold=Ramp(.6f,.99f,y);
                    const float reach=11.5f+drop*9+3*FMath::Cos(y*4)+1.32f*fold*curl+.45f*lace;
                    const float spray=Ramp(.81f,.99f,y+.045f*lace+.043f*curl);
                    const float streak=.5f+.5f*FMath::Sin(drift*1.35f+2*curl+4*y);
                    const float glint=.27f*streak+.32f*spray;
                    const FVector at(x,reach*side,-14+19*y+crest*(.46f+1.28f*fold)-19*drop+1.62*FMath::Sin(x*.19f));
                    SeaSurface.Vertex(at,FLinearColor(.012f+.52f*spray,.14f+glint,.28f+glint,
                        (.38f+.3f*streak+.15f*spray)*fade*Ramp(0,.26f,y)));
                    if(k==32&&j%2){
                        const float f=FMath::Frac(.94f*u+.618f*j+.21f*side);
                        const FVector sprayAt=at+FVector(-.7*f,-side*f*2.5,8*f*(1-f)+.32*lace);
                        Put(Gems(j%3?6:0),sprayAt,FRotator(21*curl,0,side*17),FVector(.066,.062,.28)*(fade*(1-f)));
                    }
                }
                if(k)SeaSurface.Row(113);
            }
        }
    }
    if(wet>.02f||zone==2){
        const float surface=zone==1?68*(t-.125f):81*(.3333f-t);
        if(FMath::Abs(surface)<12.f)for(int k=0;k<=22;k++){
            const float r=.05f+k*.91f;
            for(int j=0;j<=72;j++){
                const float a=j*PI/36;
                const float ripple=FMath::Sin(r*1.84f+u*3+1.2f*FMath::Sin(4*a));
                const float edge=.5f+.49f*ripple;
                SeaSurface.Vertex(FVector(r*FMath::Cos(a),r*FMath::Sin(a),surface+ripple*.33),
                    FLinearColor(.14f+.27f*edge,.48f+.35f*edge,.76f+.2f*edge,.28f+.5f*edge));
            }
            if(k)SeaSurface.Row(73);
        }
    }
    Cataract(zone==1?u*2:-u*3,wet);
    for(int i=0;i<150;i++){
        const float a=i*2.39996f+.19f*u;
        const float phase=FMath::Frac(i*.3634f+u*(.22f+.023f*(i%8)));
        const float r=4.7f+.53f*(i%11);
        const FVector q(r*FMath::Cos(a),r*FMath::Sin(a),(zone==2?-1:1)*(phase-.5f)*28);
        if(wet>.01f)Put(Gems(i%4?0:6),q,FRotator::ZeroRotator,FVector(.027,.027,.19)*wet);
        else if(zone==2&&t<.68f){
            const float fall=1-Ramp(.39f,.68f,t);
            Put(Gems(i%4?0:6),q,FRotator(0,0,12*FMath::Sin(a)),FVector(.035,.035,.22)*fall);
        }else if(zone==3)Put(Gems(i%3?1:5),q+FVector(6,0,0),FRotator(-28,0,0),FVector(.028,.028,.19));
    }
}
void PassageLens(FVector& eye,FVector& target,float& fov){
    const float t=Transit(),u=ReduceMotion?.5f:FMath::Frac(t*(G.crossing.destination==2?3:2));
    const int beat=PassageShot();
    fov=76;
    if(G.crossing.destination==1){
        eye=beat?FVector(-10,-4+6*u,-2.1+3*u):FVector(-8,3-5*u,4-3*u);
        target=FVector(0,0,beat?-.58:.15);
    }else if(G.crossing.destination==2&&beat==0){
        eye=FVector(8,-6+3*u,-2.7+4*u);
        target=FVector(-1,0,1);
    }else{
        const bool crash=G.crossing.destination==3;
        eye=FVector(-13.8+1.8*u,3.1-5*u,crash?4.8:2.1);
        target=FVector(4,0,crash?-.7-2.5*t:beat==1?3.3:1.44);
        fov=crash?85:84;
    }
    Lantern->SetWorldLocation((eye*.4+FVector(0,0,2.5))*100);
    Lantern->SetIntensity(2100);
}
// The point where a guardian breaks through the surface is the same one
// used by the cinematic camera. Only the art departs from simulation space.
FVector ArrivalRoot(bool dusk=false)const{
    const auto& d=G.dragon;
    const int role=d.round;
    const V center=dusk?G.court.twin:d.p;
    FVector loc=Pos(center,d.height);
    if(d.state==12){
        const float glide=1-Ramp(0,1,d.phase);
        loc+=FVector(7,dusk?23:role==4?-23:0,0)*glide;
    }else if(role==1||role==2||role==3||role==6){
        const float t=d.state==2?d.phase:d.state<=1?0.f:1.f;
        const float hidden=1-Ramp(.03f,.78f,t);
        // Sirocco swims up in a long arc. The stag's antlers surface first.
        const float drop=role==1?3.84f:role==2?5.9f:role==3?5.25f:6.1f;
        loc.Z-=drop*hidden;
        const float lunge=role==2?6.f:role==3?2.7f:role==6?2.2f:.6f;
        loc-=FRotator(0,Yaw(d.dir),0).Vector()*(hidden*lunge);
        if(role==2)loc.Z+=3.6f*FMath::Sin(PI*Ramp(0,1,t));
    }
    return loc;
}
void Herald(){
    const auto& d=G.dragon;
    const FVector center=Pos(d.p,.12f);
    const bool active=d.state==2;
    if(!active&&d.state>1)return;
    const bool clock=d.round==4||d.round==5;
    if(clock)return;
    const float t=active?d.phase:0.f;
    const int tint=d.round==6?3:d.round==1?5:0;
    if(!active){
        Band(center,1.94,tint);
        for(int i=0;i<12;i++){
            const float a=i*PI/6;
            Put(Gems(tint),center+FVector(FMath::Cos(a)*1.7,FMath::Sin(a)*1.7,.24+.11*FMath::Sin(Time*2+i)),FRotator(0,Time*17,0),FVector(.054,.054,.15));
        }
        return;
    }
    for(int j=0;j<3;j++){
        const float w=FMath::Clamp(1.55f*t-.26f*j,0.f,1.f);
        if(w>0&&w<1)Band(center+FVector(0,0,.05*j),.32f+5.5f*w,tint,FRotator(0,j*17,0),1.2f*(1-w));
    }
    for(int i=0;i<72;i++){
        const float f=t*2.16f-FMath::Frac(i*.61803f);
        if(f<=0||f>=1)continue;
        const float angle=i*2.39996f;
        const float reach=.9f+f*(2.8f+.49f*(i%6));
        const float h=(6.f+.74f*(i%9))*f*(1.f-f);
        const FVector point=center+FVector(FMath::Cos(angle)*reach,FMath::Sin(angle)*reach,h);
        Put(Gems(i%3?tint:6),point,FRotator(f*132.f,i*39,0),FVector(.085,.086,.27)*(1-f));
    }
}
