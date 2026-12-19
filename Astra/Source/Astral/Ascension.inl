// Player-local display only. Multiple levels from a single kill form one
// ribbon and one readout instead of a stack of coincident effects.
struct FRise {
    int From=0, To=0;
    float At=0;
} Rises[4];
void MarkRise(int who,int level){
    if(who<0||who>=G.localPlayers||Menu||PartyReplay)return;
    auto& r=Rises[who];
    const bool cascade=r.From&&level>r.To&&Time>=r.At&&Time-r.At<.48f;
    r={cascade?r.From:level-1,level,cascade?r.At:Time};
}
static FLinearColor Spectrum(float phase){
    constexpr int count=7;
    const FLinearColor bands[]={{1,.11f,.19f},{1,.53f,.08f},{1,.91f,.23f},{.1f,.98f,.45f},
        {.07f,.8f,1},{.25f,.33f,1},{.84f,.14f,1}};
    const float u=phase-FMath::FloorToFloat(phase);
    const int i=FMath::Clamp(int(u*count),0,count-1);
    return FMath::Lerp(bands[i],bands[(i+1)%count],u*count-i);
}
FVector RiseFoot(int who)const{
    return Pos(G.party[who].p,WizardLift(who)+G.player(who).jumpHeight+G.riderLift(who));
}
void PaintRises(){
    if(Menu||Cinema())return;
    for(int who=0;who<G.localPlayers;who++){
        auto& r=Rises[who];
        const float t=Time-r.At;
        if(!r.From||t<0||t>1.56f||G.party[who].hp<=0)continue;
        const bool local=who==Eyes;
        const FVector origin=RiseFoot(who);
        const float opacity=(ReduceFlashes?.37f:.83f)*(local?.54f:1.f);
        const float turn=ReduceMotion?.19f:.92f;
        const int segments=Fast?14:28;
        if(t<1.04f){
            const float glow=opacity*FMath::SmoothStep(0.f,.12f,t)*(1-FMath::SmoothStep(.77f,1.04f,t));
            for(int strand=0;strand<3;strand++){
                for(int j=0;j<=segments;++j){
                    const float v=float(j)/segments;
                    const float step=FMath::Clamp((t-.39f*(1-v))/.85f,0.f,1.f);
                    const float a=2*PI*(strand/3.f+turn*step+.16f*v);
                    const FVector outward(FMath::Cos(a),FMath::Sin(a),0);
                    const float radius=(local?1.47f:.64f)+.26f*FMath::Sin(step*PI)+.23f*(1-step);
                    const FVector at=origin+radius*outward+FVector(0,0,.06+step*(local?1.28:2.45));
                    const float taper=FMath::Sin(v*PI);
                    const FVector width=(outward*.056+FVector(0,0,.091))*(taper+.06f);
                    FLinearColor c=Spectrum(.333f*strand+v*.42f+.61f*step);
                    c.A=0;
                    Plasma.Vertex(at-width,c);
                    c=FMath::Lerp(c,FLinearColor::White,.26f);c.A=glow*taper;
                    Plasma.Vertex(at,c);
                    c.A=0;Plasma.Vertex(at+width,c);
                    if(j)Plasma.Row(3);
                }
            }
        }
        if(t<.82f||ReduceMotion)continue;
        const FVector eye=Lens->GetActorLocation()*.01;
        for(int k=0;k<(Fast?19:37);k++){
            const float age=(t-.82f-.11f*FMath::Frac(k*.817f))/.62f;
            if(age<=0||age>=1)continue;
            const float a=k*2.39996f;
            const float velocity=.51f+FMath::Frac(k*.531f);
            const double d=(local?1.65:.43)+velocity*1.44*(1-(1-age)*(1-age));
            const FVector spark=origin+FVector(FMath::Cos(a)*d,FMath::Sin(a)*d,
                (local?.8:2.3)+age*(.4+velocity*1.25)-age*age*1.53);
            const FVector normal=(eye-spark).GetSafeNormal();
            FVector x,y;normal.FindBestAxisVectors(x,y);
            FLinearColor tint=Spectrum(k*.264f+.1f*age);
            const float size=.085f*velocity*(1-age);
            for(int arm=0;arm<2;arm++){
                const FVector along=(arm?x:y)*size,across=(arm?y:x)*size*.31;
                tint.A=0;Plasma.Vertex(spark-along-across,tint);Plasma.Vertex(spark-along+across,tint);
                tint.A=opacity;Plasma.Vertex(spark-across,tint);Plasma.Vertex(spark+across,tint);
                Plasma.Row(2);
                tint.A=0;Plasma.Vertex(spark+along-across,tint);Plasma.Vertex(spark+along+across,tint);
                Plasma.Row(2);
            }
        }
    }
}
template<class TBox,class TLabel>
void RiseLabels(float w,float h,float scale,TBox& box,TLabel& say){
    FVector2D placed[4];int n=0;
    for(int i=0;i<G.localPlayers;i++){
        const int who=(Seat+i)%G.localPlayers;
        const auto& r=Rises[who];
        const float t=Time-r.At;
        if(!r.From||t<0||t>=2.22f||G.party[who].hp<=0)continue;
        FVector2D point;
        if(who==Eyes)point=FVector2D(.5*w,h*.27);
        else{
            if(!PC->ProjectWorldLocationToScreen((RiseFoot(who)+FVector(0,0,2.64))*100.,point,true))continue;
            point/=scale;
            if(point.X<0||point.X>w||point.Y<0||point.Y>h)continue;
        }
        float x=FMath::Clamp(float(point.X),103.f,w-103);
        float y=FMath::Clamp(float(point.Y)-32-(ReduceMotion?0.f:22*FMath::SmoothStep(0.f,.44f,t)),90.f,h-183.f);
        for(int j=0;j<n;j++)if(FMath::Abs(placed[j].X-x)<202&&FMath::Abs(placed[j].Y-y)<41)y=placed[j].Y-43;
        placed[n++]=FVector2D(x,y);
        const float fade=FMath::SmoothStep(0.f,.14f,t)*(1-FMath::SmoothStep(1.73f,2.22f,t));
        box(x-98,y,196,34,FLinearColor(.002f,.009f,.027f,.87f*fade));
        for(int j=0;j<28;j++){
            auto c=Spectrum(.5f+j/28.f+(ReduceMotion?0.f:t*.31f));c.A=fade;
            box(x-98+7*j,y+33,7,2,c);
        }
        say(x,y+6,FString::Printf(TEXT("Level %d    →    %d"),r.From,r.To),21,FLinearColor(1,.88f,.59f,fade),true,184);
    }
}
