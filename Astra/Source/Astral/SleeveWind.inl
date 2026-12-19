// Elbow streamers share the forearm's instance and use the drape material.
// The inlet at the wrist is painted rigid. Only tailor.py's marked silk
// tails receive a weight; hands, rings and the wand never inherit it.
struct FSleeveState {
    FVector Last=FVector::ZeroVector;
    FFollowSpring Stream,Cross,Bounce;
    float Clock=-1;
    int School=-1;
};
FSleeveState Sleeves[4][2]{};
void SleeveWind(int who,int model,int arm,const FVector& elbow,const FQuat& hand,
                float phase,float clock,bool fallen,float cast){
    if(!Drape[model])return;
    auto& state=Sleeves[who][arm];
    const auto& dress=Drapes[who];
    const auto& coat=dress.Coat;
    const float angle=FMath::DegreesToRadians(dress.Yaw);
    const float c=FMath::Cos(angle),s=FMath::Sin(angle);
    const float side=arm?-1.f:1.f;
    const float dt=clock-state.Clock;
    const FVector tip=elbow+hand.RotateVector(FVector(0,0,-.17));
    if(state.School!=model||dt<0||dt>.24f||fallen){
        state={};state.School=model;
    }else if(dt>0){
        const FVector impulse=(tip-state.Last)*(.31/dt);
        const float pull=FMath::Clamp(float(c*impulse.X+s*impulse.Y),-1.f,1.f);
        const float across=FMath::Clamp(float(s*impulse.X-c*impulse.Y),-1.f,1.f);
        const float rise=FMath::Clamp(float(-impulse.Z),-1.f,1.f);
        const int n=FMath::Max(1,FMath::CeilToInt(dt*120));
        const float h=dt/n;
        static constexpr float rates[]={15.1f,18.6f,13.9f,12.1f};
        const float rate=rates[model];
        for(int j=0;j<n;j++){
            state.Stream.Step(pull,rate,.62f,h);
            state.Cross.Step(across,rate,.64f,h);
            state.Bounce.Step(rise,rate*1.28f,.59f,h);
        }
    }
    state.Last=tip;state.Clock=clock;
    static constexpr float weights[]={.50f,.33f,.48f,.57f};
    const float wind=FMath::Clamp(.48f*coat.Stream.Value+.41f*state.Stream.Value+.26f*cast,-.23f,.81f);
    const float cross=FMath::Clamp(.52f*coat.Side.Value+.54f*state.Cross.Value+
        side*(.24f*cast+.13f*dress.Pressure),-.78f,.78f);
    const float lift=FMath::Clamp(.42f*coat.Lift.Value+.91f*state.Bounce.Value,-1.f,1.f);
    const float values[]={
        wind,cross,lift,
        FMath::Clamp(coat.Twist.Value,-.3f,.3f),.48f*coat.Air.Value,.59f*coat.Stride.Value,
        dress.Weave*1.36f+side*.44f,phase+side*.63f,fallen?0.f:weights[model]*(ReduceMotion?.35f:1.f),
        c,s,dress.Pressure};
    static_assert(UE_ARRAY_COUNT(values)==FBatch::MotionWidth);
    Batches.FindChecked(FName(Part[model][3+arm*2])).Motion.Append(values,FBatch::MotionWidth);
}
