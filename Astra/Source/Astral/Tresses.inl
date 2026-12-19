// The sculpted hairline stays on the animated head. Long loose curls and
// plaits follow the artist's curves. Simulate one centreline per lock and
// interpolate its fibres locally, so adding highlights costs no solver work.
struct FLockGuide {
    int School;
    float Radius;
    FVector Rest[13];
};
inline static const FLockGuide HairPaths[]={
#include "TressBind.inl"
};
struct FLockChain {
    FVector P[13],Velocity[13];
};
struct FHairGroom {
    FLockChain Chains[UE_ARRAY_COUNT(HairPaths)];
    int Model=-1;
    FQuat Head=FQuat::Identity;
    FVector Origin=FVector::ZeroVector;
    float Last=-1;
} Grooms[4];

void MoveLocks(int who,int model,const FVector& origin,const FQuat& head,const FQuat& chest,
               float clock,float dt,bool reset,bool fallen){
    if(model==1||Sculpted(model)||BaselineHair)return;
    auto& groom=Grooms[who];
    const auto& wind=Drapes[who];
    const float distance=float(FVector::DistSquared(origin,.01*Lens->GetActorLocation()));
    if(distance>26*26&&!PortraitStudy.Active){groom.Model=-1;return;}
    const bool detail=distance<9*9||PortraitStudy.Active;
    const bool near=distance<15*15||detail;
    bool bind=reset||model!=groom.Model||clock-groom.Last>.18f||clock<groom.Last||
        FVector::DistSquared(origin,groom.Origin)>1.44;
    dt=FMath::Clamp(dt,0.f,.067f);
    // Restrict maximum integration step, independent of presentation cadence.
    const int steps=FMath::Clamp(FMath::CeilToInt(100*dt),1,7);
    const float h=dt/steps;
    const bool plait=model==2;
    const float motion=fallen?0.f:(ReduceMotion?.3f:1.f);
    const float load=plait?.64f:1.f;
    const FQuat delta=head.Inverse()*groom.Head;
    const FQuat robe=head.Inverse()*chest;
    const FVector shift=head.UnrotateVector(groom.Origin-origin).GetClampedToMaxSize(.09);
    const auto& hair=wind.Hair;
    const float back=FMath::Clamp(wind.Coat.Stream.Value+.45f*wind.Coat.Air.Value,0.f,1.3f);
    const float sway=hair.Side.Value+.65f*hair.Twist.Value;
    for(int n=0;n<int(UE_ARRAY_COUNT(HairPaths));n++){
        const auto& path=HairPaths[n];
        if(path.School!=model)continue;
        FLockChain& strand=groom.Chains[n];
        const FVector* rest=path.Rest;
        FVector* p=strand.P;
        const float seed=n*2.39996f;
        const float gust=wind.Locks*2.43f+seed;
        const float side=rest[0].Y>0?1.f:-1.f;
        FVector goal[13];
        float lengths[13]{};
        for(int j=0;j<=12;j++){
            const float t=j/12.f;
            const float bend=t*t*(3-2*t),tip=t*t;
            const float curl=FMath::Sin(gust-3.4f*t);
            const float ripple=FMath::Cos(.71f*gust+2.1f*t);
            const float spread=FMath::Sin(seed*1.7f);
            const FVector flow(-back*.143f+.014f*curl,
                .114f*sway+.019f*curl+(.05f*spread+.038f*side)*back,
                back*(.072f+.066f*tip)+.052f*hair.Lift.Value+.019f*ripple);
            goal[j]=FMath::Lerp(rest[j],robe.RotateVector(rest[j]),.69f*bend)+
                flow*(bend*motion*load);
            lengths[j]=j?float((rest[j]-rest[j-1]).Size()):0.f;
            if(bind||j<2){
                p[j]=goal[j];strand.Velocity[j]=FVector::ZeroVector;
            }else if(dt>0){
                // Preserve some world inertia when turning. A teleport resets
                // both position and velocity, including transfers between seats.
                p[j]+=(delta.RotateVector(p[j])-p[j]+.31*shift)*(motion*bend*.58);
            }
        }
        if(!bind&&dt>0)for(int step=0;step<steps;step++){
            FVector before[13];
            for(int j=2;j<=12;j++){
                before[j]=p[j];
                const float stiffness=(plait?176.f:222.f)+(12-j)*24.f;
                strand.Velocity[j]=(strand.Velocity[j]+(goal[j]-p[j])*(h*stiffness))/
                    (1.f+h*(plait?17.f:14.f));
                p[j]+=strand.Velocity[j]*h;
            }
            // Resolve stretch, then protect the skull/cowl and the upper
            // mantle. Locks outside the shoulder can still swing forward.
            for(int pass=0;pass<3;pass++)for(int j=2;j<=12;j++){
                FVector d=p[j]-p[j-1];
                const FVector correction=d*(1-lengths[j]/FMath::Max(.0001,d.Size()));
                const float freeBase=j==2?0.f:.39f;
                p[j-1]+=correction*freeBase;
                p[j]-=correction*(1-freeBase);
                const float freedom=.008f+j*.009f;
                p[j]=goal[j]+(p[j]-goal[j]).GetClampedToMaxSize(freedom);
                if(fallen)continue;
                FVector x=robe.UnrotateVector(p[j]);
                if(x.Z>-.11&&FMath::Abs(x.Y)<.15&&x.X<0)
                    x.X=FMath::Min(x.X,-.072-.055*(1-FMath::Abs(x.Y)/.15));
                if(plait&&x.Z<-.035&&x.X<-.125){
                    const double cape=.226+.144*FMath::SmoothStep(.089,.27,-x.Z);
                    x.X=FMath::Min(x.X,-cape);
                }else if(x.Z<-.07){
                    const double radius=FMath::Clamp(.12+(-x.Z-.07)*.5,.12,.29);
                    const double edge=FMath::Max(0.,1.-FMath::Square(x.Y/.315));
                    x.X=FMath::Min(x.X,-radius*FMath::Sqrt(edge));
                }
                p[j]=robe.RotateVector(x);
            }
            for(int j=2;j<=12;j++)strand.Velocity[j]=
                ((p[j]-before[j])/h).GetClampedToMaxSize(2.);
        }
        if(GroomReview&&Test==92){
            float stretch=1.f;
            for(int j=1;j<=12;j++){
                if(p[j].ContainsNaN()||strand.Velocity[j].ContainsNaN()){
                    UE_LOG(LogTemp,Error,TEXT("Non-finite guide %d at %d"),n,j);return;
                }
                stretch=FMath::Max(stretch,float((p[j]-p[j-1]).Size()/lengths[j]));
            }
            if(stretch>1.75f||!p[0].Equals(rest[0],.0001)){
                UE_LOG(LogTemp,Error,TEXT("Guide %d frame %d stretched %.3f"),n,TravelFrame,stretch);
            }
            if(TravelFrame%120==25||TravelFrame%120==119){
                UE_LOG(LogTemp,Display,TEXT("ASTRA GROOM guide=%d stretch=%.3f speed=%.3f"),n,stretch,strand.Velocity[12].Size());
            }
        }
        RenderLock(origin,head,path,p,n,detail,near);
    }
    groom.Model=model;groom.Last=clock;groom.Head=head;groom.Origin=origin;
}

// A rotation-minimising frame keeps the plaits from flipping at inflections.
// Each braid is three interleaved, tapered sections. Free hair has a denser
// central sweep, a lighter broken edge and a few loose, finer flyaways.
void RenderLock(FVector origin,FQuat head,const FLockGuide& guide,const FVector* nodes,
                int id,bool detail,bool near){
    using C=FLinearColor;
    const int school=guide.School;
    const bool braid=school==2;
    const int fibers=detail?(braid?3:4):near?3:1;
    const int samples=detail?(braid?48:36):near?(braid?24:12):6;
    const C base=school==0?C(.54,.488,.455):braid?C(.080,.033,.019):C(.252,.164,.337);
    const C edge=school==0?C(.95,.87,.765):braid?C(.239,.112,.042):C(.575,.411,.704);
    const float seed=2.39996f*id;
    FVector direction(0,1,0);
    FVector frame[49],cross[49],points[49];
    for(int i=0;i<=samples;i++){
        const float span=12.f*i/samples;
        const int k=FMath::Min(11,int(span));
        const auto& a=nodes[k];const auto& b=nodes[k+1];
        const FVector ta=.5*(b-nodes[FMath::Max(0,k-1)]),tb=.5*(nodes[FMath::Min(12,k+2)]-a);
        const FVector axis=FMath::CubicInterpDerivative(a,ta,b,tb,double(span-k)).GetSafeNormal();
        points[i]=FMath::CubicInterp(a,ta,b,tb,double(span-k));
        cross[i]=(axis^direction).GetSafeNormal();
        direction=(cross[i]^axis).GetSafeNormal();
        frame[i]=direction;
    }
    for(int fiber=0;fiber<fibers;fiber++){
        const bool fine=braid?fiber==3:fiber>2;
        const int sides=detail&&!fine?8:4;
        const float phase=seed+fiber*(braid?2*PI/3:2.4f);
        for(int i=0;i<=samples;i++){
            const float t=float(i)/samples;
            const float s=FMath::Sin(PI*t);
            const float theta=phase+(braid?44:2.7f)*t;
            const float radius=guide.Radius*(braid?1-.32f*t:1-.61f*t)*
                (1-.985f*FMath::SmoothStep(braid?.82f:.72f,1.f,t));
            const bool tie=braid&&((i*48/samples>=35&&i*48/samples<=37)||i*48/samples==9);
            const float width=!near?1:braid?(fine?.10f:.57f):fiber==0?1.03f:fine?.055f:.31f;
            const float offset=!near?0:braid?(fine?1.f:.62f):fiber==0?0:fine?1.04f+.05f*s:.79f;
            float x=FMath::Sin(theta),y=FMath::Cos(braid?theta*2:theta);
            if(braid)y*=.52f;
            const FVector centre=points[i]+(frame[i]*x+cross[i]*y)*(radius*offset);
            const float shine=.5f+.5f*FMath::Cos(points[i].Z*27.f+.55f*points[i].Y);
            for(int ring=0;ring<=sides;ring++){
                const float u=2*PI*ring/sides;
                const float a=FMath::Cos(u),b=FMath::Sin(u);
                const FVector local=frame[i]*a+cross[i]*b;
                C tint=FMath::Lerp(base,edge,(fine?.67f:.17f)+shine*.24f+.08f*a);
                tint*=FMath::Clamp(.61f+.4f*s+.17f*t+.1f*b,.47f,1.12f);
                if(tie)tint=ring%2?C(.89,.51,.127):C(.52,.285,.063);
                tint.A=1;
                const FVector surface=centre+(frame[i]*a+cross[i]*(b*(braid?.88f:.65f)))*
                    (radius*width*(tie?1.25f:1.f));
                HairArt.Vertex(origin+head.RotateVector(surface),tint,head.RotateVector(local));
            }
            if(i)HairArt.Row(sides+1);
        }
    }
}
