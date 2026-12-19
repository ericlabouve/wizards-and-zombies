// The Blender timeline unfurls once, loops while guarded, then flies to the
// recorded point of contact. Only presentation uses these curves.
struct FAegisPose { float Radius,Spin,Flare,Travel,Tumble; };
static FAegisPose AegisPose(float frame){
    static constexpr FAegisPose poses[]={
        #include "AegisMotion.inl"
    };
    const float f=FMath::Clamp(frame-1,0.f,float(UE_ARRAY_COUNT(poses)-1));
    const int k=FMath::Min(int(f),int(UE_ARRAY_COUNT(poses))-2);
    const auto& a=poses[k];const auto& b=poses[k+1];
    return {FMath::Lerp(a.Radius,b.Radius,f-k),FMath::Lerp(a.Spin,b.Spin,f-k),
            FMath::Lerp(a.Flare,b.Flare,f-k),FMath::Lerp(a.Travel,b.Travel,f-k),
            FMath::Lerp(a.Tumble,b.Tumble,f-k)};
}
bool ShowingAegis(int who)const{
    if(G.player(who).counterChain.left>0)return true;
    for(const auto& fx:DuelVFX)
        if(fx.Hit.type==Night::CounterHit&&fx.Hit.who==who&&fx.Hit.size==fx.Hit.combo&&Time-fx.Begin<fx.Span)return true;
    return false;
}
void DrawAegis(int who,const FDuelBeat* fx,float t){
    const auto& hero=G.party[who];
    const auto& player=G.player(who);
    const auto& chain=player.counterChain;
    const bool burst=fx&&fx->Hit.size==fx->Hit.combo;
    const bool hands=who==Eyes;
    const int school=hero.type&3;
    const bool guardian=(fx?fx->Hit.slot:chain.source)==Night::MaxDead;
    const V target=fx?fx->Hit.b:G.targetPoint(chain.source);
    const V origin=fx?fx->Hit.a:hero.p;
    const float distance=(target-origin).length();
    const FVector contact=fx?fx->Contact:guardian?BossContact(target):Pos(target,1.22f);
    const FVector root=Pos(origin,1.29f+player.jumpHeight+WizardLift(who)+G.riderLift(who));
    const FVector forward=(contact-root).GetSafeNormal(.0001,FVector::ForwardVector);
    const FRotator gaze(Look,Bearing,0);
    const FVector face=hands?gaze.Vector():forward;
    const FVector centre=hands?
        Pos(origin,1.67f+player.jumpHeight+WizardLift(who)+G.riderLift(who))+gaze.RotateVector(FVector(.68,-.123,-.006)):
        root+forward*FMath::Min(1.22f,.408f*distance);
    const float r=hands?.179f:guardian?1.02f:.713f;
    // Cant the guard toward the spectator in the side shot. Its trajectory
    // always follows the attacker's actual contact, independent of view.
    const FVector view=(centre-Lens->GetActorLocation()*.01).GetSafeNormal();
    const FQuat basis=(face+view*(hands?0.:.57)).Rotation().Quaternion();
    const FVector right=basis.GetRightVector(),up=basis.GetUpVector();
    auto radial=[&](float a){return right*FMath::Cos(a)+up*FMath::Sin(a);};
    auto rotation=[&](float a,float tilt=0.f){
        return (basis*FQuat(FVector::ForwardVector,a)*FQuat(FVector::RightVector,tilt)).Rotator();
    };
    const float energy=ReduceFlashes?.36f:1.f;
    const float elapsed=Sim::CounterLead+(fx?fx->Hit.size-1:chain.done)*Sim::CounterBeat-
                        (fx?0.f:G.untilCounterBeat(who));
    const float clock=FMath::Max(0.f,elapsed-.4f)*(ReduceMotion?.32f:1.f);
    const float phase=FMath::FloorToFloat(clock)*PI*.5f;
    const auto guard=AegisPose(elapsed<.4f?1+elapsed*60:25+FMath::Frac(clock)*60);
    const auto pose=burst?AegisPose(85+42*t):guard;
    const float spin=phase+guard.Spin+(burst?pose.Spin-PI*.5f:0.f);
    const float u=pose.Travel;
    const float travelSize=hands?FMath::Lerp(r,FMath::Min(.86f,distance*.2f),u):r;
    const FVector core=FMath::Lerp(centre,contact,double(u));
    const float pulse=chain.done&&!fx?FMath::Clamp(G.untilCounterBeat(who)/Sim::CounterBeat,0.f,1.f):0;
    const float size=travelSize*pose.Radius*(1+.095f*pulse*pulse);

    if((!fx||burst)&&size>.003f){
        // A shallow transparent bowl behind the gold filigree catches
        // light along three turning, spiral-shaped caustics.
        const auto hue=SparkColour(school);
        const int steps=Fast?30:54;
        for(int j=0;j<=8;j++){
            const float v=.03f+j*.12f;
            for(int k=0;k<=steps;k++){
                const float a=k*2*PI/steps;
                const float crest=FMath::Pow(.5f+.5f*FMath::Cos(3*a-5*v-4*spin),5.f);
                auto tint=FMath::Lerp(hue,FLinearColor(.46f,.91f,1.f),crest);
                tint.A=energy*(.045f+.21f*crest+.17f*pulse+.18f*v*v*v)*(1-u)*(hands?.55f:1.f);
                Plasma.Vertex(core+(radial(a)*v+face*(.18f*(1-v*v)))*size,tint);
            }
            if(j)Plasma.Row(steps+1);
        }
        Put("AegisRose",core,rotation(spin),FVector(size));
        for(int j=0;j<12;j++){
            const float a=j*PI/6;
            const float lift=travelSize*pose.Flare*(1+.14f*(j%3));
            const float roll=pose.Tumble*(j%2?1.f:-1.f);
            Put("AegisVane",core+radial(a+spin)*lift,rotation(a+spin,roll),FVector(size));
            Put("AegisLace",core+radial(a-spin)*lift,rotation(a-spin,-roll),FVector(size));
            if(!Fast&&j%2==0)Put("AegisGlint",core+radial(a+spin)*(.926f*size),
                rotation(a-spin),FVector(size*energy*(.045f+.045f*FMath::Sin(5*spin+a))));
        }
    }
    if(!fx)return;
    // Each flick strikes a different point of the moving rim.
    const float flick=burst?t*2.9f:t;
    if(flick<1){
        const float a=fx->Hit.size*2.4f+spin;
        const FVector hot=centre+radial(a)*(.84*r);
        for(int j=0;j<(Fast?10:20);j++){
            const FVector dir=radial(a+j*2.4f)*(.44+.11*(j%5))+forward*(.16+.13*(j%6));
            const FVector spark=hot+(dir*(1.6f*flick)-up*(.43f*flick*flick))*r;
            const float light=energy*(1-flick);
            Ray(spark,spark+dir*(r*.26f*light),j%3?5:school,light*(hands?.4f:1.45f));
            Put("AegisGlint",spark,rotation(a+j),FVector(r*.112f*light));
        }
    }
    if(!burst)return;
    // The rim separates into individual glittering fragments, coiling
    // inward before breaking outward against the attacker.
    const int count=Fast?28:60;
    for(int j=0;j<count;j++){
        const float a=j*2.4f+spin;
        const float k=FMath::Clamp((t-.11f-.018f*(j%9))/.55f,0.f,1.f);
        if(k>0&&k<1){
            const float spread=FMath::Sin(PI*k);
            const FVector tip=FMath::Lerp(centre,contact,double(k*k))+
                radial(a)*travelSize*((1-k)*.83f+spread*(.21f+.11f*(j%7)));
            const FVector dir=(contact-tip).GetSafeNormal();
            const float weight=travelSize*spread*energy;
            Put(j%3?"AegisShard":"AegisGlint",tip,rotation(a+k*7,k*8),FVector(weight*(.055f+.02f*(j%4))));
            Ray(tip,tip-dir*(weight*.35f),j%4?5:school,weight*1.4f);
        }
        const float hit=FMath::Clamp((t-.59f-.012f*(j%7))/.33f,0.f,1.f);
        if(hit>0&&hit<1){
            const float radius=guardian?1.27f:.72f;
            const FVector dir=radial(j*2.4f)-forward*(.16f+.11f*(j%5));
            const FVector pos=contact+dir*radius*(1.8f-hit)*hit*(.72f+.136f*(j%7));
            const float weight=(1-hit)*energy;
            Ray(pos,pos-dir*(radius*.34f*weight),j%2?school:5,1.9f*weight);
            Put("AegisGlint",pos,rotation(a),FVector(.117f*radius*weight));
        }
    }
}
