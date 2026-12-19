// Weighted oilcloth and kelp in M_Drape, retaining each rig's last wind
// on a fall. No per-vertex CPU motion and no new draws. Far meshes use
// the unmodified portrait material and receive no custom-data uploads.
struct FTatterWind {
    float Stream=0,Cross=0,Lift=0,Twist=0,Drive=0,Clock=0,Step=0,Force=0;
    void Gather(const FHordeTravel& h,int model,float clock,float wind,float release,float recoil){
        const float weight=h.Weight;
        const float impact=FMath::SmoothStep(.62f,1.f,wind)+FMath::SmoothStep(0.f,1.f,release);
        const float shove=1.f-FMath::SmoothStep(.055f,.34f,h.ShoveAge);
        const float drift=FMath::Clamp(.69f*weight*h.Ahead+.43f*impact+
            shove*h.ShoveX-.33f*h.Brake,-.42f,.82f);
        Stream=drift;
        Cross=FMath::Clamp(-.39f*weight*h.Across-.34f*h.Turn-.44f*shove*h.ShoveY,-.72f,.72f);
        Lift=FMath::Clamp(.76f*recoil+shove*.75f+.58f*impact-.58f*h.Brake,-.67f,.9f);
        Twist=.16f*h.Turn+.069f*FMath::Sin(h.Phase-.6f)*weight;
        Drive=FMath::Sin(h.Phase-.39f)*weight;
        Clock=clock*(model==5?1.28f:model==6?.76f:.94f);
        Step=h.Phase;
        Force=FMath::Clamp(weight*.72f+.4f*recoil+.37f*impact+.41f*shove,0.f,1.f);
    }
};
void DrownedCloth(int model,int joint,const FQuat& orientation,float scale,const FTatterWind& wind,float fall){
    if(!Drape[model]||(model==6&&joint==1))return;
    auto& batch=Batches.FindChecked(FName(Part[model][joint]));
    const auto forward=orientation.GetForwardVector();
    const float gain=(model==6?.39f:joint?.58f:.48f)*scale*(ReduceMotion?.35f:1.f);
    const float values[]={
        wind.Stream,wind.Cross,wind.Lift+.31f*FMath::Sin(PI*fall),
        wind.Twist,0.f,wind.Drive,
        wind.Clock+.5f*fall,wind.Step,gain*(1-FMath::SmoothStep(.08f,.88f,fall)),
        float(forward.X),float(forward.Y),wind.Force
    };
    static_assert(UE_ARRAY_COUNT(values)==FBatch::MotionWidth);
    batch.Motion.Append(values,FBatch::MotionWidth);
}
