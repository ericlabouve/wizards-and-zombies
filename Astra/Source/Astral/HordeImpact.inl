#include "TatterWind.inl"
#include "GuardPlates.inl"

// Local rendering history, intentionally separate from the recycled simulation
// slots. Capture what was on screen, including a half-finished swing or climb.
struct FDeadRig {
    FQuat Joint[12]{};
    FQuat Facing=FQuat::Identity;
    FVector Hips=FVector::ZeroVector;
    float Scale=1,SetAt=-1;
    int Model=0;
    bool Diver=false;
    FTatterWind Wind;
    FGuardPlates Plates;
};
struct FRecoil {
    FVector Travel=FVector::ZeroVector;
    float Start=-1,Power=0,Height=.6f,Offset=0;
};
struct FFallPose {
    FDeadRig Rig;
    FVector Push;
    float Begin,Duration,Spin;
    bool Execution;
};
FDeadRig HordeLast[Night::MaxDead]{};
FRecoil HordeHits[Night::MaxDead]{};
TArray<FFallPose> Falls;
#include "GuardWear.inl"
void ResetHordeArt(){
    LostGuards.Reset();
    Falls.Reset();
    for(auto& rig:HordeLast)rig.Model=0;
    for(auto& hit:HordeHits)hit=FRecoil{};
}
void EmitHorde(int slot,int joint,const char* mesh,const FVector& centre,const FQuat& rotation,float size){
    auto& cache=HordeLast[slot];
    if(joint==0)cache.Hips=centre;
    cache.Joint[joint]=rotation;
    Emit(mesh,centre,rotation,size);
    if(joint<2){
        if(joint==0){
            auto& h=HordeTravel[slot];
            const auto& a=G.dead[slot];
            cache.Plates=FGuardPlates::Fit(slot,cache.Model,a.hp,a.maxHp);
            const auto& hit=HordeHits[slot];
            const float age=Time-hit.Start;
            const float recoil=hit.Start<0?0.f:hit.Power*(1-FMath::SmoothStep(.05f,.45f,age));
            const float wind=a.mind.swipeLeft>0?1.f-a.mind.swipeLeft/Sim::swipeWindup(a):0.f;
            const float release=FMath::Clamp(a.casting/Sim::SwipeRecovery,0.f,1.f);
            cache.Wind.Gather(h,cache.Model,CastStill[slot+4],wind,release,recoil);
        }
        DrownedCloth(cache.Model,joint,rotation,size,cache.Wind,0.f);
    }else if(joint==2||joint==4)WearGuard(cache,(joint-2)/2,centre,rotation,size);
}
// Sample the struck body once, on the fixed step. The flare keeps this
// point even when the victim moves, falls or the slot is reused.
FVector ContactAt(V at)const{
    if(!G.contactMask)return FVector::ZeroVector;
    for(int i=0;i<Night::MaxDead;i++){
        if(!(G.contactMask&(1ULL<<i)))continue;
        const auto& c=G.contacts[i];
        if((c.ground-at).length()>.045f)continue;
        const auto& r=HordeLast[i];
        const float h=c.height;
        const float body=c.type==2?2.63f:c.type==1?1.52f:1.73f;
        FVector centre=Pos(at,c.lift+h*body);
        if(r.Model==4+c.type&&Time-r.SetAt<.2f&&FVector::DistSquared2D(centre,r.Hips)<.81){
            const auto* b=Bind[r.Model];
            const FVector head=r.Hips+r.Joint[0].RotateVector(b[1]-b[0])*r.Scale;
            const float u=FMath::Clamp((h-.48f)/.41f,0.f,1.f);
            centre=h<.48f?FMath::Lerp(Pos(at,c.lift),r.Hips,h/.48f):FMath::Lerp(r.Hips,head,u);
        }
        const FVector side(-c.travel.x,-c.travel.z,0);
        return centre+side*(c.offset*(c.type==2?.46:.24)*(h>.81f?.46:1.));
    }
    return FVector::ZeroVector;
}
void RecordHordeHits(){
    if(!G.contactMask)return;
    for(int i=0;i<Night::MaxDead;i++){
        if(!(G.contactMask&(1ULL<<i)))continue;
        const auto& c=G.contacts[i];
        const FVector push=c.travel.length()>.01f?FVector(-c.travel.z,c.travel.x,0):-Rotary(0,Yaw(c.facing)).GetForwardVector();
        ShedGuard(i,c,push);
        auto& hit=HordeHits[i];
        if(!c.fatal){
            hit={push,Time,c.strength,c.height,c.offset};
            continue;
        }
        hit=FRecoil{};
        auto& old=HordeLast[i];
        CastLastModel[i+4]=0;
        const int model=4+FMath::Clamp(c.type,0,2);
        if(old.Model!=model||Time-old.SetAt>.2f||FVector::DistSquared2D(old.Hips,Pos(c.ground))>2.25){
            old.Plates={};old.Wind={};old.Model=model;old.Facing=Rotary(0,Yaw(c.facing));old.Diver=false;
            old.Scale=model==6?1.48f:model==5?.92f:1.f;
            old.Hips=Pos(c.ground,c.lift)+old.Facing.RotateVector(Bind[model][0])*old.Scale;
            for(auto& joint:old.Joint)joint=old.Facing;
        }
        if(!Passage()&&(c.execution||(c.ground-G.party[Seat].p).length()<29)){
            // Keep the finishing target through the strike. A normal death
            // takes a different amount of time for each body mass.
            if(Falls.Num()>=24)Falls.RemoveAt(0,1,EAllowShrinking::No);
            Falls.Add({old,push,Time,model==6?.82f:model==5?.43f:.57f,
                .29f*FMath::Sin(i*1.83f)+.6f*c.offset,c.execution});
        }
        old.Model=0;
    }
    G.contactMask=0;
}
void DrawHordeFalls(){
    if(Passage()){Falls.Reset();LostGuards.Reset();return;}
    GuardDebris();
    const FVector up=FVector::UpVector;
    for(int i=Falls.Num()-1;i>=0;--i){
        const auto& f=Falls[i];
        const float t=Time-f.Begin-(f.Execution?.51f:0.f);
        const float fade=FMath::SmoothStep(f.Duration+.17f,f.Duration+.68f,t);
        if(fade>=1||Time<f.Begin){Falls.RemoveAtSwap(i,1,EAllowShrinking::No);continue;}
        const auto& r=f.Rig;
        const int model=r.Model;
        const bool brute=model==6,runner=model==5;
        const auto* b=Bind[model];
        const float u=FMath::Clamp(t/f.Duration,0.f,1.f);
        const float sink=FMath::SmoothStep(0.f,brute?.64f:.94f,u);
        const float topple=FMath::SmoothStep(brute?.31f:.01f,1.f,u);
        const float bounce=FMath::Sin(PI*FMath::Clamp((t-f.Duration)/.16f,0.f,1.f));
        const FVector push=FRotator(0,22*f.Spin,0).RotateVector(f.Push);
        const FVector axis=up^push;
        const float spin=(runner?(f.Spin<0?-1.f:1.f)*1.13f:f.Spin*.68f)*topple;
        const FQuat flat=FQuat(axis,1.52*topple-.08*bounce)*FQuat(up,spin)*r.Facing;
        const FQuat chest=FQuat::Slerp(r.Joint[0],flat,FMath::SmoothStep(0.f,.55f,u));
        const float size=r.Scale*(1-.25f*fade);
        FVector root=r.Hips+push*(runner?.95:brute?.43:.64)*sink;
        const float floor=Height({float(root.Y),float(-root.X)});
        // Runners skid, brutes buckle onto their knees before keeling over.
        const float landing=floor+size*((brute?.235f:.164f)+.052f*bounce);
        root.Z=FMath::Lerp(r.Hips.Z,double(landing),brute?.65f*sink+.35f*topple:sink)
            +size*((runner?.13f:.046f)*FMath::Sin(PI*u)-fade*.74f);
        const auto anchor=[&](int j){return root+chest.RotateVector(b[j]-b[0])*size;};
        Emit(Part[model][0],root,chest,size);
        DrownedCloth(model,0,chest,size,r.Wind,u);
        const FVector head=anchor(1);
        const FQuat neck=FQuat::Slerp(r.Joint[1],chest*Rotary(-7,34*f.Spin,11*bounce),sink);
        Emit(Part[model][1],head,neck,size);
        DrownedCloth(model,1,neck,size,r.Wind,u);
        Emit(r.Diver?"ADiver":Crest[model-4],head,neck,size);
        if(u<.55f)Emit(r.Diver?"AToll":EyesOfDead[model-4],head,neck,size);
        for(int j=2;j<10;j+=2){
            const bool arm=j<6;
            const double side=j%4==2?1.:-1.;
            const float delay=arm?.09f:0.f;
            const float fold=FMath::SmoothStep(delay,.92f,u);
            const FVector joint=anchor(j);
            const FVector out=axis*side;
            const FVector bone=b[j+1]-b[j];
            if(!arm){
                // Keep the heel planted while the knee folds. It slides out
                // as the weight of the torso comes down, one leg trailing.
                const float footSlide=FMath::SmoothStep(brute?.46f:.18f,1.f,u);
                const float extension=brute?(side>0?.81f:.64f):runner?(side>0?.59f:.87f):.85f;
                const float calf=b[j+1].Z-HordeAnkle;
                const float thigh=bone.Size();
                const FVector boot=FMath::Lerp(r.Hips+r.Facing.RotateVector(b[j]-b[0])*size,
                    root+size*(out*.19-push*extension),footSlide);
                const FVector delta=(FVector(boot.X,boot.Y,floor+.118*size)-joint)/size;
                const float span=FMath::Clamp(float(delta.Size()),.08f,calf+thigh-.0001f);
                const FVector line=delta.GetSafeNormal();
                const float along=(span*span+thigh*thigh-calf*calf)/(2*span);
                const float lift=FMath::Sqrt(FMath::Max(0.f,thigh*thigh-along*along));
                const FVector bend=FVector::VectorPlaneProject(up+out*.28-push*.74,line).GetSafeNormal();
                const FVector knee=line*along+bend*lift;
                const FQuat hip=FQuat::FindBetweenNormals(r.Facing.RotateVector(bone).GetSafeNormal(),knee.GetSafeNormal())*r.Facing;
                const FQuat ankle=FQuat::FindBetweenNormals(-up,(line*span-knee).GetSafeNormal())*r.Facing;
                const float plant=FMath::SmoothStep(0.f,.38f,u);
                const FQuat thighPose=FQuat::Slerp(r.Joint[j],hip,plant);
                Emit(Part[model][j],joint,thighPose,size);
                const auto shinPose=FQuat::Slerp(r.Joint[j+1],ankle,plant);
                const auto kneePoint=joint+thighPose.RotateVector(bone)*size;
                Emit(Part[model][j+1],kneePoint,shinPose,size);
                const int foot=(j-6)/2;
                const auto toe=FQuat::Slerp(r.Joint[10+foot],shinPose,topple);
                Emit(DeathBoots[model-4][foot],kneePoint+shinPose.RotateVector(FVector(0,0,-calf))*size,toe,size);
                continue;
            }
            const FVector dir=out*.82+push*.28;
            const FVector goal=dir+up*FMath::Clamp((landing-joint.Z)/(.37*size),-.9,.6);
            const FQuat first=FQuat::FindBetweenNormals(r.Facing.RotateVector(bone).GetSafeNormal(),goal.GetSafeNormal())*r.Facing;
            const FQuat rot=FQuat::Slerp(r.Joint[j],first,fold);
            const FVector elbow=joint+rot.RotateVector(bone)*size;
            const FVector end=out*.39+push*(runner?.82:-.67);
            const FQuat last=FQuat::FindBetweenNormals(-up,end.GetSafeNormal())*r.Facing;
            const FQuat distal=FQuat::Slerp(r.Joint[j+1],last,FMath::SmoothStep(delay,.99f,u));
            Emit(Part[model][j],joint,rot,size);
            WearGuard(r,(j-2)/2,joint,rot,size);
            Emit(Part[model][j+1],elbow,distal,size);
        }
        const float dust=(t-f.Duration+.025f)/.36f;
        if(dust>0&&dust<1&&!Fast){
            for(int k=0;k<(brute?12:6);k++){
                const float span=FMath::Sin(PI*dust);
                const FVector air=FRotator(0,k*137,0).Vector()*dust*size*(.5+.16*(k%4));
                const FVector chip=root+push*.27+air;
                Put(Gems(3),FVector(chip.X,chip.Y,floor+.04+.17*span*size),FRotator(231*dust,k*79,160*dust),FVector(.034,.012,.027)*span*size);
            }
        }
        if(fade>0){
            for(int k=0;k<(Fast?4:9);k++){
                const float h=FMath::Frac(fade+.13f*k);
                const FVector ash=root+push*(.72*FMath::Sin(k*8.3))+axis*(.3*FMath::Cos(k*2.3))+up*(h+.73*fade);
                Put(Gems(k%3?3:5),ash,FRotator(190*h,k*54,81*h),FVector(.026,.023,.081)*FMath::Sin(h*PI)*(1-fade));
            }
        }
    }
}
