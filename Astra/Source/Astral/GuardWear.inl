// The engraved shoulder and its hanging skirt meet along a jagged seam.
// Keep the pivot on the same articulated upper arm through a fatal fall.
struct FLooseGuard {
    FVector Origin,Velocity;
    FQuat Start;
    float Size,At,Spin,Ground;
};
TArray<FLooseGuard> LostGuards;

float GuardSize(const FDeadRig& rig,const FVector& joint)const{
    if(!Lens)return 0;
    const float d2=float(FVector::DistSquared(joint,Lens->GetActorLocation()*.01));
    const float factor=rig.Model==6?1.44f:rig.Model==5?.89f:.96f;
    // Let trim recede into the underlying rig at distance. No freestanding
    // slivers are left at the boundary, including on an overhead camera.
    const float range=rig.Scale*rig.Scale;
    return factor*(1-FMath::SmoothStep(121.f*range,225.f*range,d2));
}
FQuat GuardFacing(int arm,FQuat q)const{return arm?q*Rotary(0,180):q;}
void WearGuard(const FDeadRig& rig,int arm,FVector joint,FQuat upper,float size){
    const unsigned bit=1u<<arm;
    if(!(rig.Plates.Worn&bit))return;
    const float value=size*GuardSize(rig,joint);
    if(value<.18f)return;
    const FQuat guard=GuardFacing(arm,upper);
    Emit("AGorget",joint,guard,value);
    if(rig.Plates.Gone&bit)return;
    if(rig.Plates.Cracked&bit){
        const float loose=FMath::Sin(rig.Wind.Step-.28f)*rig.Wind.Force;
        const FVector shift=guard.RotateVector(FVector(0,.022f+.006f*loose,-.021f)*value);
        Emit("AFallplate",joint+shift,guard*Rotary(0,0,-5.f-4.f*loose),value);
    }else Emit("AFallplate",joint,guard,value);
}
void ShedGuard(int slot,const Sim::Contact& c,const FVector& push){
    auto& rig=HordeLast[slot];
    if(rig.Model!=4+c.type||c.type<0||c.type>2||Time-rig.SetAt>.2f||
        FVector::DistSquared2D(rig.Hips,Pos(c.ground))>2.25)return;
    const auto& body=G.dead[slot];
    const auto next=FGuardPlates::Fit(slot,rig.Model,c.fatal?0.f:body.hp,body.maxHp);
    const unsigned breaks=rig.Plates.Breaking(next);
    rig.Plates=next;
    if(!breaks||ReduceMotion||Passage())return;
    for(int arm=0;arm<2;arm++){
        if(!(breaks&(1u<<arm)))continue;
        const int j=2+2*arm;
        const auto* b=Bind[rig.Model];
        const FVector pivot=rig.Hips+rig.Joint[0].RotateVector((b[j]-b[0])*rig.Scale);
        const float size=rig.Scale*GuardSize(rig,pivot);
        if(size<.32f)continue;
        const auto q=GuardFacing(arm,rig.Joint[j]);
        const auto origin=pivot+q.RotateVector(FVector(0,.18,-.12)*size);
        const float side=arm?-1.f:1.f;
        const auto fling=push*(.69f+.78f*c.strength)+rig.Facing.RotateVector(FVector(0,side*1.03,.43));
        // A single short-lived plate, no particles or new light sources.
        // Multiple mass kills in one tick cannot flood the foreground.
        if(LostGuards.Num()>=(Fast?3:6))LostGuards.RemoveAt(0,1,EAllowShrinking::No);
        LostGuards.Add({origin,fling,q,size,Time,side*(.7f+.3f*c.strength),Height(c.ground)});
    }
}
void GuardDebris(){
    for(int i=LostGuards.Num()-1;i>=0;i--){
        const auto& p=LostGuards[i];
        const float t=Time-p.At;
        if(t<0||t>.62f||ReduceMotion){
            LostGuards.RemoveAtSwap(i,1,EAllowShrinking::No);
            continue;
        }
        const auto q=p.Start*Rotary(360*t,210*t*p.Spin,650*t*p.Spin);
        const float size=p.Size*(1-FMath::SmoothStep(.37f,.62f,t));
        auto centre=p.Origin+p.Velocity*t;
        centre.Z=FMath::Max(double(p.Ground+.062f*size),centre.Z-8.5*t*t);
        Emit("AFallplate",centre-q.RotateVector(FVector(0,.18,-.12)*size),q,size);
    }
}
