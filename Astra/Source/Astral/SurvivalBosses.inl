// The three ancestral Endless grounds use the shared simulation, including
// both halves of the parent arrival and the forest's hidden encounter.

bool SurvivalBossMovie() const {
    return !G.adventure && !G.training && G.map>=0 && G.map<3 &&
        (G.forestMovie() || G.dragon.state==11 || G.dragon.state==12);
}

static float SBEase(float a,float b,float x){
    const float u=FMath::Clamp((x-a)/(b-a),0.f,1.f);
    return u*u*(3.f-2.f*u);
}

V SBDragonPoint() const {
    const auto& d=G.dragon;
    if(G.map==1 || d.state!=12 || d.round!=5) return d.p;
    const float u=1-d.phase;
    return d.p-d.dir*(36*u*u)+V{d.dir.z,-d.dir.x}*(40*d.phase*u*u*u);
}

void SurvivalBossLens(FVector& eye,FVector& target,float& fov) const {
    if(G.forestMovie()){
        const bool sprout=G.grovePhase==Sim::Sapling;
        const float age=G.groveTime;
        const float reveal=sprout?SBEase(0,2.4f,age):SBEase(.34f,3.15f,age);
        const FVector root=Pos(Sim::RootHeart);
        const float arc=ReduceMotion?0.f:.37f*(reveal-.5f);
        target=root+FVector(0,0,sprout?.31f+.19f*reveal:4.24f+1.91f*reveal);
        const float radius=sprout?3.39f-.49f*reveal:15.7f-5.5f*reveal;
        eye=root+FVector(-FMath::Cos(.65f+arc)*radius,FMath::Sin(.65f+arc)*radius,
                        sprout?1.11f-.34f*reveal:4.33f-1.61f*reveal);
        fov=sprout?54.f:76.f-5.f*reveal;
        return;
    }
    const auto& d=G.dragon;
    const bool down=d.state==11,pyre=G.map==1;
    const float t=d.phase, size=d.scale;
    const FVector ground=Pos(d.p),face(-d.dir.z,d.dir.x,0),flank(-face.Y,face.X,0);
    if(down){
        // A fallen parent can be anywhere on the map, including a side room.
        target=ground+FVector(0,0,1.4f*size);
        eye=ground+size*(face*4.f+flank*(ReduceMotion?4.8f:4.f+1.5f*t)+FVector(0,0,2.8f));
        fov=66.f;
    }else{
        const V path=SBDragonPoint();
        const FVector body(-path.z,path.x,ground.Z+FMath::Max(0.f,d.height));
        const float drift=ReduceMotion?0.f:(1.f-t);
        const float framing=pyre?SBEase(.10f,.43f,t):1.f;
        target=body+FVector(0,0,size*(.32f+2.15f*framing));
        eye=ground+size*(face*(5.75f+1.45f*drift)+flank*(3.72f-drift)+FVector(0,0,2.1f+drift));
        fov=76.f;
    }
}


FVector SBChest=FVector::ZeroVector;
V SBChestAt{};
float SBChestTime=-100;
FVector SurvivalContact() const {
    const auto& d=G.dragon;
    // Retain the previous render's moving sternum for the focus solver.
    if(Time>=SBChestTime&&Time-SBChestTime<.12f&&(SBChestAt-d.p).length()<1.5f)
        return SBChest;
    return Pos(d.p+d.dir*(.30f*d.scale),d.height+d.scale*(d.state<=1?1.27f:2.15f));
}
// Keep rigid plates in the static mesh batches. Only the two-joint seams
// crossing the neck, wing membranes and tail go through the live vertex pass.
struct FSBJoint { int Parent; FVector Offset; const char *Matte,*Glow,*Detail=nullptr; };
#include "SurvivalBind.inl"
struct FSBSeam { float X,Y,Z,NX,NY,NZ,R,G,Blue,W; int32 A,B; };
struct FSBSkin { TArray<FSBSeam> Pieces; TArray<int32> Tri; } SBSkins[4];
void LoadSurvivalBossArt(){
    Bank(TEXT("survivalboss"));
    TArray<uint8> bytes;
    if(!FFileHelper::LoadFileToArray(bytes,*(DataDir()/TEXT("survivalboss.skin")))||
            bytes.Num()<4||FMemory::Memcmp(bytes.GetData(),"SBF1",4)){
        UE_LOG(LogTemp,Error,TEXT("Missing or invalid Endless dragon skin"));return;
    }
    static_assert(sizeof(FSBSeam)==48);
    FMemoryReader stream(bytes);stream.Seek(4);
    for(auto& skin:SBSkins){
        int32 n=0,ni=0;stream<<n<<ni;
        if(stream.IsError()||n<=0||n>50000||ni<=0||ni>250000||ni%3||
           stream.Tell()+48*n+4*ni>stream.TotalSize())return;
        skin.Pieces.SetNumUninitialized(n);skin.Tri.SetNumUninitialized(ni);
        stream.Serialize(skin.Pieces.GetData(),48*n);stream.Serialize(skin.Tri.GetData(),4*ni);
        for(auto& pt:skin.Pieces)if(uint32(pt.A)>=20||uint32(pt.B)>=20){
            skin.Pieces.Reset();skin.Tri.Reset();return;
        }
        for(auto idx:skin.Tri)if(uint32(idx)>=uint32(n)){
            skin.Pieces.Reset();skin.Tri.Reset();return;
        }
    }
}
struct FSBFrame {
    FVector R=FVector::ZeroVector,Rest=FVector::ZeroVector,P=FVector::ZeroVector;
    FQuat Q=FQuat::Identity;
    FVector Point(const FVector& v,float size)const{return P+Q.RotateVector(v*size);}
};
static FQuat SBQuat(FVector r){
    return FQuat(FVector::RightVector,r.X)*FQuat(FVector::UpVector,-r.Y)*FQuat(FVector::ForwardVector,-r.Z);
}
void SBBind(const FSBJoint* joints,FSBFrame* bones,int count,const FVector& root,const FQuat& rotation,float size){
    for(int i=0;i<count;i++){
        auto& b=bones[i];const auto& joint=joints[i];
        const int p=joint.Parent;
        b.Rest=joint.Offset+(p<0?FVector::ZeroVector:bones[p].Rest);
        b.P=p<0?root+rotation.RotateVector(joint.Offset*size):bones[p].Point(joint.Offset,size);
        b.Q=(p<0?rotation:bones[p].Q)*SBQuat(b.R);
    }
}
void SBShow(const FSBJoint* joints,const FSBFrame* bones,int count,float size,bool dark=false){
    const float range=(Fast?12.f:22.f)*size;
    const bool close=Lens&&(Lens->GetActorLocation()*.01-bones[0].P).SizeSquared()<range*range;
    for(int i=0;i<count;i++){
        const auto& b=bones[i];const auto& joint=joints[i];
        if(joint.Matte)Emit(joint.Matte,b.P,b.Q,size);
        if(close&&joint.Detail)Emit(joint.Detail,b.P,b.Q,size);
        if(joint.Glow&&!dark)Emit(joint.Glow,b.P,b.Q,size);
    }
}
void SBDeform(const FSBFrame* bones,float size,int species){
    const int base=Irises.Points.Num();
    const auto& skin=SBSkins[species];
    Irises.Shape=Irises.Shape*16777619u+uint32(species+34217);
    for(const auto& pt:skin.Pieces){
        const auto& a=bones[pt.A];const auto& b=bones[pt.B];
        FVector p(pt.X,pt.Y,pt.Z),n(pt.NX,pt.NY,pt.NZ);
        FVector point=a.Point(p-a.Rest,size),normal=a.Q.RotateVector(n);
        if(pt.W>0){
            point=FMath::Lerp(point,b.Point(p-b.Rest,size),pt.W);
            normal=FMath::Lerp(normal,b.Q.RotateVector(n),pt.W).GetSafeNormal();
        }
        Irises.Vertex(point,FLinearColor(pt.R,pt.G,pt.Blue,1),normal);
    }
    for(int i:skin.Tri)Irises.Indices.Add(base+i);
}
// Analytic two-link solve. Keep a claw planted for 60% of each step, then
// sweep forward. The toe target follows the actual Mount Pyre slope.
void SBPlant(FSBFrame* bones,const FVector& root,const FQuat& turn,float size,float stride,float walk,bool swiping){
    for(int j=0;j<4;j++){
        if(swiping&&j==2)continue;
        const bool front=!(j&1);
        const int joint=10+(j/2)*6+2*(j%2);
        auto& hip=bones[joint];auto& knee=bones[joint+1];
        const FVector tip(front?1.02:-.96,j<2?(front?.73:.84):(front?-.73:-.84),.023);
        const FVector toe=knee.Point(tip-knee.Rest,size);
        const float p=FMath::Frac(stride+(j>=2?.5f:0.f)+(front?0.f:.25f));
        const float swing=FMath::Clamp((p-.6f)/.4f,0.f,1.f);
        FVector goal=root+turn.RotateVector((tip+FVector(1.72f*(.3f-p+SBEase(.6f,1,p)),0,0))*size);
        goal.Z=FMath::Clamp(double(Height({float(goal.Y),float(-goal.X)})),root.Z-.5*size,root.Z+.5*size)+
            (.023+.19*FMath::Square(FMath::Sin(PI*swing)))*size;
        const double floor=Height({float(toe.Y),float(-toe.X)})+.018*size;
        FVector planted=toe;planted.Z=FMath::Max(planted.Z,FMath::Clamp(floor,root.Z-.5*size,root.Z+.5*size));
        goal=FMath::Lerp(planted,goal,walk);
        if((goal-toe).SizeSquared()<.00001)continue;
        const auto arm=knee.P-hip.P,leg=toe-knee.P,dir=(goal-hip.P).GetSafeNormal();
        const double a=arm.Size(),b=leg.Size();
        const double distance=FMath::Clamp((goal-hip.P).Size(),FMath::Abs(a-b)+.001,a+b-.001);
        const double along=(a*a-b*b+distance*distance)/(2*distance);
        const auto pole=(arm-dir*(dir|arm)).GetSafeNormal();
        if(pole.IsNearlyZero())continue;
        const auto next=dir*along+pole*FMath::Sqrt(FMath::Max(0.,a*a-along*along));
        hip.Q=FQuat::FindBetweenVectors(arm,next)*hip.Q;
        knee.P=hip.P+next;
        knee.Q=FQuat::FindBetweenVectors(leg,dir*distance-next)*knee.Q;
    }
}
// Wind-up embers and a three-dimensional blast follow the animated mouth.
// The footprint, unlike the mouth, matches the exact damage test in inFire().
void SBBreath(const FVector& muzzle,int dye){
    const auto& d=G.dragon;
    const V start=d.p+d.aim*(2.2f*d.scale),cross={-d.aim.z,d.aim.x};
    const float length=d.breathLength,t=d.elapsed;
    const bool inhale=d.state==4;
    if(length<.05f)return;
    const float opacity=(ReduceFlashes?.49f:1.f);
    const FLinearColor tint=dye==2?FLinearColor(.13f,.97f,.36f):
        dye==5?FLinearColor(1,.52f,.05f):FLinearColor(1,.12f,.013f);
    const FLinearColor core=dye==2?FLinearColor(.85f,1,.62f):FLinearColor(1,.85f,.39f);
    auto rim=[&](float u,float side){
        return Pos(start+d.aim*(length*u)+cross*(side*(.93f*d.scale+.23f*length*u)),.094f);
    };
    for(int i=0;i<12;i++)for(float s:{-1.f,1.f})
        Ray(rim(i/12.f,s),rim((i+.68f)/12.f,s),dye,1.26f);
    if(inhale){
        const float p=d.phase;
        for(float s:{-1.f,1.f})
            Ray(rim(FMath::Max(0.f,p-.11f),s),rim(p,0),dye,1.83f);
        const int n=Fast?12:27;
        for(int i=0;i<n;i++){
            const float f=FMath::Frac(i*.7481f+t*1.66f),r=(1-f)*d.scale;
            const float a=i*2.4f+f*3.1f;
            const FVector out=FVector(-cross.z,cross.x,0)*FMath::Cos(a)+FVector::UpVector*FMath::Sin(a);
            const FVector point=muzzle+(out*.86+FVector(-d.aim.z,d.aim.x,0)*.66)*r;
            Put(Gems(i%4?dye:6),point,(muzzle-point).Rotation(),FVector(.057*d.scale*FMath::Sin(f*PI)));
        }
        Put(Gems(dye),muzzle,FRotator(0,t*157,56),FVector(.21*p*d.scale));
        return;
    }
    // Layered, helical tongues collapse against the floor and fray into
    // travelling cinders. Stable strip dimensions avoid per-frame allocations.
    const FVector side(-cross.z,cross.x,0);
    const int bands=Fast?6:11,rows=Fast?14:26;
    for(int k=0;k<bands;k++){
        const float spread=(k-(bands-1)*.5f)*2.f/(bands-1);
        for(int row=0;row<=rows;row++){
            const float u=float(row)/rows;
            const float angle=k*5.27f+u*15.f-t*13.4f;
            const float wave=.52f+.48f*FMath::Sin(angle*.83f+k);
            const float flare=.93f*d.scale+.23f*length*u;
            const float reach=SBEase(0,.64f,u);
            const float lateral=.87f*spread+.13f*FMath::Sin(angle);
            const float lift=.24f+(.16f+.58f*wave)*flare;
            const FVector floor=rim(u,lateral);
            const FVector center=FMath::Lerp(muzzle,floor+FVector::UpVector*lift,SBEase(0,.52f,u))+
                FVector(-d.aim.z,d.aim.x,0)*(length*u*(1.f-SBEase(0,.52f,u)));
            const float width=(.15f+.17f*wave)*flare*(.33f+.67f*reach);
            const FVector across=side*(.68f+.32f*FMath::Cos(angle))+FVector::UpVector*FMath::Sin(angle);
            for(int j=-2;j<=2;j++){
                const float edge=j*.5f;
                auto color=FMath::Lerp(core,tint,FMath::Clamp(.85f*u+.22f*FMath::Abs(edge)+.14f*wave,0.f,1.f));
                color.A=opacity*(1.f-edge*edge)*(.47f+.29f*wave)*(1.f-SBEase(.76f,1.f,u));
                Plasma.Vertex(center+across*(edge*width*1.65f),color);
            }
            if(row)Plasma.Row(5);
        }
    }
    for(int j=0;j<(Fast?12:27);j++){
        const float f=FMath::Frac(j*.381f+t*.95f);
        const float shift=.88f*FMath::Sin(j*42.4f);
        const auto p=rim(f,shift)+FVector::UpVector*(.22f+f*f*(.8f+1.8f*FMath::Abs(shift)));
        Put(Gems(j%5?dye:5),p,FRotator(f*208,j*53,0),FVector(.08*d.scale*(1.f-f*.71f)));
    }
}
void SBSwipe(bool whip){
    const auto& d=G.dragon;
    const float p=d.phase,r=whip?8.5f:4.9f*G.dragonPace();
    const float reach=whip?180.f:94.f,angle=Yaw(d.aim);
    auto arc=[&](float u,float size,float up){
        return Pos(d.p+Forward(angle+(u*2.f-1.f)*reach)*size,up);
    };
    if(p<(whip?.58f:.55f)){
        for(int j=0;j<30;j++)Ray(arc(j/30.f,r,.12f),arc((j+.67f)/30.f,r,.12f),4,1.5f);
    }
    if(p<=.39f||p>.83f)return;
    const float head=SBEase(.39f,.7f,p),fade=1.f-SBEase(.62f,.83f,p);
    for(int k=0;k<(whip?1:3);k++){
        for(int j=0;j<=23;j++){
            const float u=j/23.f,s=FMath::Max(0.f,head-u*.46f);
            const float h=.64f+(whip?.3f:1.45f*(1.f-s)+k*.36f);
            const float rad=r*(whip?.95f:.96f-k*.055f);
            for(int v=-1;v<=1;v++)Plasma.Vertex(arc(s,rad+v*.34f,h+v*.17f),
                FLinearColor(1,.44f,.12f,v?0.f:fade*(1-u)*(ReduceFlashes?.46f:1.f)));
            if(j)Plasma.Row(3);
        }
    }
}
float SBLast=-1,SBHeading=0,SBWalk=0,SBTracking=0;
int SBPrev=-1,SBMap=-1,SBStage=-1;
void SBDragon(float dt){
    const auto& d=G.dragon;
    const int state=d.state;
    if(!d.round||state==10){ SBPrev=-1;return; }
    const bool fresh=SBPrev<0||SBMap!=G.map||SBStage!=d.round||dt<=0.f;
    const float p=d.phase,size=d.scale;
    const float stride=d.walked/(size*1.72f);
    const bool inAir=state==9||state==12||state==15;
    const bool landing=state==12&&d.round==5&&G.map!=1;
    const float air=state==9?SBEase(0,.18f,p):state==15?FMath::Sin(p*PI):
                    state==12?1.f-SBEase(.79f,1.f,p):0.f;
    const float beat=p*(state==9?3.15f:landing?2.5f:3.55f)*2*PI;
    const float asleep=state<=1?1.f:state==2?1.f-SBEase(0,.74f,p):0.f;
    const float death=state==8||state==11?1.f:state==7?SBEase(0,1,p):0.f;
    const float inhale=state==4?SBEase(0,1,p):0.f,exhale=state==5?1.f:0.f;
    const float raise=state==2?FMath::Sin(PI*p):0.f;
    const float roar=state==2?SBEase(.16f,.39f,p)*(1-SBEase(.70f,.94f,p)):0.f;
    const float stagger=state==6?FMath::Sin(p*PI)*(1-.54f*p):0.f;
    const float coil=state==14?SBEase(0,.36f,p)*(1-SBEase(.36f,.75f,p)):0.f;
    const float idle=FMath::Sin(Time*(.69f*asleep+1.68f*(1-asleep))+G.map)*(1-death);
    const float hurt=FMath::Clamp(d.hurt/.22f,0.f,1.f);
    const float desired=Yaw(d.dir);
    if(!fresh&&state==3&&SBPrev==3)
        SBHeading=FMath::FixedTurn(SBHeading,desired,dt*360);
    else if(!fresh&&state==2)
        SBHeading=FMath::FixedTurn(SBHeading,desired,dt*(160+200*raise));
    else SBHeading=desired;
    SBWalk=state==3?FMath::FInterpConstantTo(SBWalk,d.walkSpeed>.01f?1.f:0.f,dt,6.f):0.f;
    const float step=FMath::Sin(stride*2*PI)*SBWalk;
    const auto gaze=state==4||state==5||state==13?d.aim:G.party[G.closestHuman(d.p)].p-d.p;
    const float look=(1-asleep)*(1-death)*FMath::Clamp(FMath::DegreesToRadians(
        FMath::FindDeltaAngleDegrees(SBHeading,Yaw(gaze))),-.49f,.49f);
    SBTracking=fresh?look:FMath::Lerp(SBTracking,look,1-FMath::Exp(-dt*4.3f));
    const float track=SBTracking;
    SBPrev=state;SBMap=G.map;SBStage=d.round;
    const V path=SBDragonPoint();
    const FVector origin(-path.z,path.x,Height(d.p)+d.height);
    const float spin=state==14?360.f*SBEase(.35f,.82f,p)-34.4f*coil:0.f;
    const FQuat turn=Rotary(0,SBHeading+spin);
    const auto* joints=G.map==0?SBD0:G.map==1?SBD1:SBD2;
    FSBFrame bones[20];
    const float mass=(.032f+.016f*asleep)*idle-.76f*asleep-.09f*stagger+.18f*raise-
                     .91f*death-SBWalk*(.11f+.022f*FMath::Cos(4*PI*stride));
    bones[0].R={.12*asleep-.072*inhale+.033*exhale-.068*stagger+.23*death+.25*coil,
                .037*step,.032*step+.08*stagger+.52*death};
    bones[1].R={.73*asleep-.30*raise-.165*inhale-.027*exhale+.17*stagger+.39*death+.016*idle,
                track*.31+.16*asleep+.035*step,-.15*asleep-.16*death};
    bones[2].R={.50*asleep-.18*raise-.105*inhale-.008*exhale+.17*stagger+.39*death+.021*step,
                track*.37+.30*asleep,.046*step+.15*death};
    bones[3].R={-.28*asleep-.13*roar+.034*FMath::Sin(p*18)*roar+.064*inhale+.007*exhale-
                .20*stagger+.13*death-.084*hurt,track*.32+.21*asleep,.055*stagger+.17*death};
    bones[4].R.X=.010+(1-asleep)*(.020+.039*(idle+1))+.45*inhale+.50*exhale+
                 roar*(.66+.046*FMath::Sin(p*32))+.18*stagger+.2*death;
    for(int j=1;j<=3;j++){
        auto& tail=bones[4+j].R;
        tail.Y=(.031+.018*j)*FMath::Sin(Time*(.92f+.06f*j)-.61f*j+G.map)*(1-death)+
            (.045+.028*j)*step+.50*asleep+.11*death;
        tail.X=.014*j*idle+.029*j*inhale+.025*j*death;
    }
    for(int j=0;j<2;j++){
        const float s=j?1.f:-1.f;
        const int k=8+6*j;
        auto& wing=bones[k].R;auto& sail=bones[k+1].R;
        wing={.055*step*s-.18*death,
              s*(.24+.30*SBWalk+.86*asleep-.37*raise-.18*inhale-.13*exhale+.43*death),
              s*(-.19-.14*asleep+.57*raise+.34*inhale+.16*exhale+.13*stagger-.38*death+.032*idle)};
        sail={0,s*(.16+.43*asleep+.26*death-.14*raise),
              s*(-.10-.12*asleep+.14*inhale+.05*exhale+.033*FMath::Sin(Time*3-s)*exhale-.17*death)};
        if(inAir){
            wing.Y+=(s*(.13+.21*FMath::Sin(beat))-wing.Y)*air;
            wing.Z+=(s*(.26+.70*FMath::Cos(beat))-wing.Z)*air;
            sail.Z+=(s*(-.15+.43*FMath::Cos(beat-.74f))-sail.Z)*air;
        }
        bones[k+2].R={-.26*asleep-.08*stagger+.30*death-.56*air,0,s*(.062*raise+.34*asleep+.41*death)};
        bones[k+3].R.X=.54*asleep-.59*death+.92*air;
        bones[k+4].R={.27*asleep+.19*death+.67*air,0,s*(.23*asleep+.24*death)};
        bones[k+5].R.X=-.49*asleep-.43*death-.87*air;
    }
    if(inAir){
        if(state==15){
            bones[0].R.Z-=.53*air;
            bones[0].R.X-=.3*FMath::Sin(2*PI*p);
        }else if(landing){
            bones[0].R.X+=(.52-.69*SBEase(.44f,.78f,p))*air;
            bones[0].R.Z-=.35*FMath::Sin(PI*p)*air;
        }else bones[0].R.X+=(state==9?-.22:.17)*air;
        bones[6].R.X-=.13*air;
    }else if(state==14){
        bones[5].R.Y+=.81*coil;
        bones[6].R.Y+=.63*FMath::Sin(2*PI*p);
        bones[5].R.X-=.46*FMath::Sin(PI*p);
    }else if(state==13){
        const float wind=SBEase(0,.43f,p),sweep=SBEase(.43f,.61f,p),release=1-SBEase(.63f,1,p);
        bones[0].R.Y+=(.22*wind-.56*sweep)*release;
        bones[16].R.X-=(.82*wind-.29*sweep)*release;
        bones[16].R.Z+=(.83*wind-1.54*sweep)*release;
        bones[17].R.X+=(.70*wind-1.12*sweep)*release;
        bones[3].R.Y+=(.2*wind-.37*sweep)*release;
        bones[4].R.X+=.36*release*wind;
    }
    SBBind(joints,bones,20,origin+turn.RotateVector(FVector(-.073*stagger,-.034*step,mass)*size),turn,size);
    if(!inAir||FMath::Abs(d.height)<.09f)SBPlant(bones,origin,turn,size,stride,SBWalk,state==13);
    SBShow(joints,bones,20,size,death>.94f);SBDeform(bones,size,G.map);
    SBChest=bones[1].P;SBChestAt=d.p;SBChestTime=Time;
    if(d.round>=4){
        const bool father=d.round==5;
        Emit(father?"SBHorns":"SBCrown",bones[3].P,bones[3].Q,size);
        Emit(father?"SBKingFace":"SBQueenFace",bones[3].P,bones[3].Q,size);
        Emit(father?"SBKingMantle":"SBQueenMantle",bones[0].P,bones[0].Q,size);
        Emit(father?"SBKingGorget":"SBQueenGorget",bones[1].P,bones[1].Q,size);
        if(death<.94f)Emit(father?"SBKingHeart":"SBQueenHeart",bones[1].P,bones[1].Q,size);
    }
    const int dye=d.round==5?4:G.map==1?1:G.map==2?2:5;
    const auto muzzle=bones[4].P+(bones[3].Q*SBQuat(bones[4].R*.44)).RotateVector(FVector(.645,0,.007)*size);
    if(state==4||state==5)SBBreath(muzzle,dye);
    // Heat leaves both nostrils before the guardian wakes. Use separate
    // exhalation cycles, allowing the two columns to drift apart in air.
    if((asleep>.1f||state==2||state==3)&&!Fast){
        for(float s:{-1.f,1.f}){
            const FVector nose=bones[3].Point(FVector(.726,s*.238,.123),size);
            const float exhalePulse=.49f+.51f*FMath::Sin(Time*(state<=1?.72f:1.68f)+G.map);
            if(exhalePulse<=.03f)continue;
            for(int k=0;k<5;k++){
                const float u=FMath::Frac(.20f*k+Time*(.89f+s*.09f));
                const float angle=5.41f*k+3.4f*Time;
                const FVector at=nose+(bones[3].Q.RotateVector(FVector(.57,s*.24,.11))*u+
                    FVector(.10*FMath::Sin(angle),.098*FMath::Cos(angle),.94*u)*u)*size;
                Put(Gems(dye),at,FRotator(u*95,angle*64,0),FVector(.033f*size*exhalePulse*FMath::Sin(PI*u)));
            }
        }
    }
    if(state==13||state==14)SBSwipe(state==14);
    if(state==9)for(int i=d.lootLanded;i<d.lootCount;i++){
        V point{};float h;
        if(G.flyingShard(i,point,h))Put(Gems(5),Pos(point,h),FRotator(24,Time*220+i*31,0),FVector(.205));
    }
    if(roar>.01f&&p<.86f){
        const float wave=SBEase(.24f,.86f,p);
        Band(muzzle+bones[3].Q.GetForwardVector()*(wave*1.77f*size),(.10f+.72f*wave)*size,
             dye,FRotationMatrix::MakeFromZ(bones[3].Q.GetForwardVector()).Rotator(),roar*.7f);
    }
}
struct FSBKeeperMotion{
    float Heading=0,Step=0,Stride=0;
    FVector Heart=FVector::ZeroVector;
    float At=-100;
    V Last{};
} SBKeeper[4];
FVector SurvivalKeeperContact(int i)const{
    if(i<0||i>=4)return FVector::ZeroVector;
    const auto& pose=SBKeeper[i];
    const auto& tree=G.trees[i];
    return Time>=pose.At&&Time-pose.At<.12f&&(pose.Last-tree.p).length()<1.5f?
        pose.Heart:Pos(tree.p,i==3?5.7f:2.69f);
}
void SBGrove(float dt){
    const bool grow=G.grovePhase==Sim::Sapling,awaken=G.grovePhase==Sim::Uprooting;
    const float age=G.groveTime,growth=grow?FMath::Clamp(age/Sim::SaplingTime,0.f,1.f):1.f;
    const float open=grow?0.f:awaken?SBEase(.42f,1.57f,age):1.f;
    const float rise=grow?0.f:awaken?SBEase(1.75f,2.96f,age):1.f;
    const float scream=awaken?SBEase(3,3.58f,age)*(1-SBEase(4.57f,5.2f,age)):0.f;
    const float height=grow?(.19f+1.93f*growth)*SBEase(1.95f,3.35f,age):2.12f;
    const auto& root=G.trees[3];
    const FVector center=Pos(root.p);
    if(grow&&age<3.39f){
        const float size=(SBEase(.13f,.77f,age)+.21f*FMath::Sin(PI*SBEase(.47f,1.2f,age)))*(1-SBEase(2.29f,3.39f,age));
        if(size>.001f){
            Put("SBShoot",center,FRotator(0,0,4.6*FMath::Sin(age*6.4f)),FVector(size));
            // A handful of pollen grains trails the spring-open motion and
            // lingers around the tips as the shoot settles.
            for(int k=0;k<14;k++){
                const float u=SBEase(.2f+k*.063f,1.68f+k*.079f,age);
                if(u<.01f||u>.99f)continue;
                const float radius=.31f*FMath::Sin(PI*u)+.186f,angle=k*2.4f+u*1.72f;
                const FVector at(FMath::Cos(angle)*radius,FMath::Sin(angle)*radius,
                                 (.19f+u*.86f+.12f*FMath::Sin(angle))*size);
                Put(Gems(k%4?2:5),center+at,FRotator(30,age*112+k*23,0),
                    FVector(.013f*FMath::Sin(PI*u)));
            }
        }
    }
    if(grow||awaken){
        const float split=awaken?SBEase(.49f,2.35f,age):0.f;
        const float shell=height*(1-SBEase(.45f,1,split));
        if(shell>.002f)for(float s:{-1.f,1.f}){
            const FVector at=center+FVector(s*split*1.86,s*split*2.51,-split*.78);
            const auto rot=Rotary(0,Yaw({.6f,.8f}))*SBQuat(FVector(0,0,-s*split*1.55));
            Emit(s<0?"SBRindL":"SBRindR",at,rot,shell);
            Emit(s<0?"SBRindLG":"SBRindRG",at,rot,shell);
        }
        const float burst=awaken?SBEase(1.8f,2.96f,age):0.f;
        Put("SBCrag",center+FVector::UpVector*(1.18*FMath::Sin(PI*burst)),FRotator::ZeroRotator,
            FVector(.34+1.77*growth+burst));
        if(awaken&&age>1.8f&&age<3.41f)Band(center+FVector::UpVector*.15,
            8.9f*SBEase(1.8f,3.41f,age),4,FRotator::ZeroRotator,1.f-SBEase(2.87f,3.41f,age));
        if(grow&&root.vinesBlock>0){
            const float block=root.vinesBlock,width=1.1f+growth*2.6f;
            const float lift=SBEase(0,.31f,block)*SBEase(0,.135f,.88f-block);
            for(auto key:{"SBVines","SBVinesG"})Put(key,center,FRotator(0,Time*115,0),
                FVector(width,width,lift*(1+2.17f*growth)));
        }
    }
    static const FSBJoint* const rigs[]={SBK0,SBK1,SBK2,SBK3};
    static constexpr const char* walls[]={"SBWall0","SBWall1","SBWall2"};
    static constexpr const char* flowers[]={"SBWall0G","SBWall1G","SBWall2G"};
    for(int i=0;i<4;i++){
        const auto& tree=G.trees[i];
        const bool boss=i==3,alive=tree.hp>0;
        if(!alive&&tree.fall<=0)continue;
        const float fall=alive?0.f:1.f-SBEase(.63f,2.f,tree.fall);
        const float size=(boss?height:1+i*.047f)*(alive?1.f:SBEase(0,.49f,tree.fall));
        if(size<.002f)continue;
        auto& move=SBKeeper[i];
        const float aim=Yaw(tree.dir);
        if(move.At<0||Time<move.At||Time-move.At>.25f||(boss&&(grow||awaken)))move.Heading=aim;
        else move.Heading=FMath::FixedTurn(move.Heading,aim,dt*(boss?230.f:170.f));
        move.Stride=FMath::FInterpTo(move.Stride,alive&&tree.walk>.01f?1.f:0.f,dt,6.7f);
        move.Step+=tree.walk*dt*(boss?1.38f:2.52f);
        const float step=FMath::Sin(move.Step)*move.Stride;
        const float progress=1-tree.windup;
        const float lift=SBEase(0,.38f,progress)*(1-SBEase(.51f,.726f,progress));
        const float slam=SBEase(.52f,.72f,progress)*(1-SBEase(.76f,1,progress));
        const float release=boss&&awaken?FMath::Sin(PI*SBEase(.42f,2.92f,age)):0.f;
        const float breath=FMath::Sin(Time*1.84f+i*2.1f);
        const float howl=boss?scream:0.f;
        const float recoil=FMath::Sin(PI*tree.hurt/.23f);
        const float heave=(boss?(rise-1)*1.69f:0.f)+.058f*FMath::Abs(step)+.016f*breath+.016f*howl*FMath::Sin(age*51);
        const auto turn=Rotary(0,move.Heading)*SBQuat(FVector(fall*1.49,0,0));
        FSBFrame bones[13];
        bones[1].R={-.22*lift+.29*slam-.16*howl+.023*breath-.09*recoil,-step*.19,.042*step+.014*FMath::Sin(Time)};
        bones[2].R={.054*FMath::Sin(Time*1.34f)-.16*howl-.075*lift+(boss?(1-open)*.49:0.),
                    .12*FMath::Sin(Time*.81f+i),.08*recoil};
        bones[3].R.X=.042+.048*breath+.29*lift+.83*howl;
        bones[4].R.Z=.034*FMath::Sin(Time*1.41f)+.021*step+.062*howl*FMath::Sin(age*12);
        for(int j=0;j<2;j++){
            const float s=j?1.f:-1.f;
            const int limb=5+j*4;
            bones[limb].R={-.12+s*step*.28-2.28*lift-.22*slam-.25*howl,
                          s*.18*step,s*(.11+.29*lift+.97*howl+1.65*release)};
            bones[limb+1].R.X=-.17-.11*step-.57*lift;
            if(boss&&open<1){
                bones[limb].R.Z=s*(2.96*(1-open)+open*(.11+1.65*release));
                bones[limb].R.X=-.3;
            }
            bones[limb+2].R.X=-step*s*.43-.52*(boss?1-rise:0);
            bones[limb+3].R.X=FMath::Max(0.f,-FMath::Cos(move.Step)*s)*.61*move.Stride+(boss?1-rise:0)*.56;
        }
        SBBind(rigs[i],bones,13,Pos(tree.p,heave*size),turn,size);
        SBShow(rigs[i],bones,13,size,fall>.78f);
        move.Heart=bones[1].Point(FVector(.62,0,.99),size);move.At=Time;move.Last=tree.p;
        // Tiny fireflies leak out of the glowing heart and gather in the
        // boughs. The two counter-rotating trails separate as the tree wakes.
        if(!Fast&&alive&&(Lens->GetActorLocation()*.01-move.Heart).SizeSquared()<576.f*size*size){
            const int hue=i==0?5:i==1?2:i==2?3:4;
            for(int n=0;n<(boss?16:7);n++){
                const float life=FMath::Frac(Time*(.26f+.013f*(n%5))+n*.617f);
                const float a=n*2.35f+life*4.7f*(n%2?-1.f:1.f);
                const float width=life*(.96f+.26f*howl);
                const auto pos=bones[1].Point(FVector(.73+width*FMath::Cos(a),width*FMath::Sin(a),.91+life*2.37),size);
                Put(Gems(hue),pos,FRotator(42,160*life,n*36),FVector(.034*size*FMath::Sin(life*PI)));
            }
        }
        if(!boss&&tree.shield>0){
            const float h=SBEase(0,.29f,tree.shield)*SBEase(0,.4f,4.4f-tree.shield);
            const V point=tree.p+tree.aim*1.35f;
            for(auto key:{walls[i],flowers[i]})Put(key,Pos(point),FRotator(0,Yaw(tree.aim),0),FVector(1,1,h));
        }
        if(tree.windup<=0)continue;
        if(tree.hostile)Circle(tree.rake?tree.aim:tree.p,tree.rake?2.75f:boss?5.4f:3.f,4,1.28f);
        if(tree.rake&&tree.windup<.4f){
            const float h=1.42f*SBEase(0,.14f,tree.windup)*(1-SBEase(.27f,.4f,tree.windup));
            for(auto key:{"SBThorns","SBThornsG"})Put(key,Pos(tree.aim),FRotator::ZeroRotator,FVector(1.72,1.72,h));
        }
        if(tree.windup<.28f){
            const float t=1-tree.windup/.28f;
            const V impact=tree.rake?tree.aim:tree.p+tree.dir*(boss?3.5f:1.93f);
            for(int k=0;k<(Fast?8:20);k++){
                const V point=impact+Forward(k*137.5f)*(t*(boss?2.66f:1.53f));
                Put(Gems(k%3==1?5:boss?4:2),Pos(point,.2f+FMath::Sin(PI*t)*(1+.43f*FMath::Cos(k*24.f))),
                    FRotator(77,t*180,k*31),FVector(.16*size*(1-t)));
            }
        }
    }
}
void SurvivalBosses(){
    if(G.adventure||G.training||G.map<0||G.map>2)return;
    const float dt=FMath::Clamp(Time-SBLast,0.f,.1f);SBLast=Time;
    SBDragon(dt);
    if(G.inForest())SBGrove(dt);
}

// Stormflight calls this with the flight target, not the ground projection.
void DrawSkyDragon(FVector origin,FRotator rotation,float scale,float hurt,float attacking){
    if(scale<.002f)return;
    const float beat=Time*.99f*2.f*PI,bank=FMath::Sin(Time*1.96f);
    const float hit=FMath::Clamp(hurt*7.f,0.f,1.f),roar=FMath::Clamp(attacking,0.f,1.f);
    FSBFrame bones[20];
    bones[0].R={.11*FMath::Sin(beat)+.07*roar,.033*bank,.095*bank+.12*hit};
    bones[1].R={-.11*FMath::Sin(beat-.37f)-.12*roar,.07*bank,0};
    bones[2].R={.067*FMath::Sin(beat-.57f)+.21*roar,-.04*bank,.078*hit};
    bones[3].R={-.068-.18*hit+.127*roar,.047*FMath::Sin(beat*.77f),0};
    bones[4].R.X=.071+.041*FMath::Cos(beat)+.52*roar+.21*hit;
    for(int j=1;j<=3;j++){
        bones[4+j].R={-.058+.118*FMath::Sin(beat-.62f*j),.22*FMath::Sin(Time*2.38f-.58f*j),0};
    }
    for(int i=0;i<2;i++){
        const int wing=8+6*i;
        const float s=i?1.f:-1.f;
        bones[wing].R={.075*s*bank,s*(.13+.21*FMath::Sin(beat)),s*(.26+.70*FMath::Cos(beat))};
        bones[wing+1].R={0,.11*s,s*(-.15+.43*FMath::Cos(beat-.74f))};
        bones[wing+2].R.X=-.56-.061*FMath::Sin(beat);
        bones[wing+3].R.X=.92+.073*FMath::Sin(beat-.31f);
        bones[wing+4].R.X=.67+.087*FMath::Sin(beat-.72f);
        bones[wing+5].R.X=-.87;
    }
    const auto turn=rotation.Quaternion();
    SBBind(SBD3,bones,20,origin-turn.RotateVector(FVector(0,0,2.08)*scale),turn,scale);
    SBShow(SBD3,bones,20,scale);SBDeform(bones,scale,3);
    // Electrical arcs begin at the wrists and terminate at moving spars.
    // Vary each branch continuously so distant highlights do not strobe.
    const float energy=ReduceFlashes?.59f:1.f;
    for(int i=0;i<2;i++){
        const float s=i?1.f:-1.f;
        const auto& sail=bones[9+i*6];
        const auto& skull=bones[3];
        const auto eye=skull.Point(FVector(.477,-s*.338,.176),scale);
        const auto brow=skull.Point(FVector(.295,-s*.443,.227),scale);
        Ray(eye,brow,0,scale*2.16f);
        Emit(Gems(6),eye,skull.Q,.08f*scale);
        const auto focus=sail.Point(FVector(.11,0,.067),scale);
        Emit(Gems(3),focus,sail.Q,.137f*scale*energy);
        for(int k=0;k<(Fast?1:3);k++){
            const float time=Time*(ReduceMotion?2.f:8.f)+i*4.6f+k*2.85f;
            const float power=energy*(.74f+.25f*FMath::Sin(time*.53f)+roar*.54f);
            auto prev=focus;
            const FVector tip=k==0?FVector(-.68,-s*2.38,-1.32):k==1?
                FVector(-1.59,-s*2.02,-1.87):FVector(-2.32,-s*1.27,-2.13);
            for(int j=1;j<=9;j++){
                const float u=j/9.f,curve=FMath::Sin(PI*u);
                FVector p=tip*u+FVector(.096+.13*FMath::Sin(time+j*2.618f),
                    -s*(.18+.12*FMath::Cos(time+j*3.6f)),.26+.14*FMath::Sin(time*.66f+j*4.32f))*curve;
                auto point=sail.Point(p,scale);
                Ray(prev,point,j%4==0?0:3,power*scale*(1.31f-.48f*u));
                if(j==5&&k==0&&!Fast){
                    const auto fork=point+sail.Q.RotateVector(FVector(.18,-s*.39,.05)*scale);
                    Ray(point,fork,3,power*scale*.81f);
                    Ray(fork,fork+sail.Q.RotateVector(FVector(.13,-s*.16,-.36)*scale),0,power*scale*.47f);
                }
                prev=point;
            }
        }
    }
    if(roar>.03f){
        const auto p=bones[4].P+(bones[3].Q*SBQuat(bones[4].R*.44)).RotateVector(FVector(.645,0,.007)*scale);
        Put(Gems(3),p,FRotator(20,Time*100,0),FVector(.27*scale*roar));
    }
}
