#include "ReliquaryRipples.inl"
void RippleCrest(V centre,float age,float gain,int patch){
    if(age<0||age>1.12f)return;
    const int arcs=Fast?16:32;
    const float width=.016f+.067f*age;
    for(int k=0;k<=arcs;k++){
        const float a=2*PI*k/arcs;
        const V dir={FMath::Cos(a),FMath::Sin(a)};
        const V p=centre+dir*(.06f+age*1.85f);
        const float opacity=.76f*gain*FReliquaryRipples::weight(p,patch)*FMath::Square(1-age/1.12f);
        for(int j=-1;j<=1;j++){
            const float lift=patch<0?.048f:.028f;
            SeaSurface.Vertex(Pos(p+dir*(j*width),lift+(j?0:.052f*opacity)),
                              FLinearColor(.46f,.89f,.92f,j?0:opacity));
        }
        if(k)SeaSurface.Row(3);
    }
}
void ReliquaryFootfalls(bool stream){
    if(ReduceMotion)return;
    for(int j=0;j<4;j++){
        if(G.party[j].hp>0)
            Ripples.tick(j,Time,G.party[j].p,j<G.localPlayers&&G.player(j).jumpHeight>.03f,stream);
    }
    for(int j=0;j<Night::MaxDead;j++)if(G.dead[j].hp>0)
        Ripples.tick(4+j,Time,G.dead[j].p,G.dead[j].entryLift>.1f,stream);
    for(const auto& wake:Ripples.wakes)if((wake.patch<0)==stream&&wake.amount>0)
        RippleCrest(wake.p,Time-wake.start,wake.amount,wake.patch);
}
void KingfisherBrook(){
    Put("RBrook",FVector::ZeroVector);
    Put("RWard",FVector::ZeroVector);
    if(G.meadowStage<1&&!CouchView())return;
    const float t=Time*(ReduceMotion?.28f:1.f);
    const int steps=Fast?6:10;
    int k=0;
    for(const auto& row:FReliquaryRipples::brook){
        for(int i=0;i<=steps;i++){
            const float u=i*(2.f/steps)-1;
            const V p=row.p+row.across*u;
            const float r=FMath::Cos(4*p.x+6*p.z+t*1.61f)*FMath::Sin(7*p.z-3*p.x-t*1.98f);
            const float foam=.46f*FMath::Pow(.5f+.5f*r,8.f);
            const float alpha=FMath::Min(1.f,(1-u*u)*4.f);
            const auto c=FLinearColor(.034f+.64f*foam,.15f+.54f*foam+.032f*r,.19f+.53f*foam+.057f*r,.57f*alpha);
            SeaSurface.Vertex(Pos(p,.021f+.011f*r),c);
        }
        if(k++)SeaSurface.Row(steps+1);
    }
    ReliquaryFootfalls(true);
}
void VaultSeepage(){
    const auto eye=Lens->GetActorLocation()*.01;
    const float t=Time*(ReduceMotion?.35f:1.f);
    const int cuts=Fast?16:28;
    for(int j=0;j<8;j++){
        const auto& patch=FReliquaryRipples::hollows[j];
        if(!CouchView()&&FVector::DistSquared(Pos(patch.p),eye)>21*21)continue;
        // Mirror the local lantern, with broken reflections at the bank.
        const auto lamp=Pos(patch.lamp,2.6f);
        const float fall=FMath::Frac(t*.482f+.331f*j);
        const float age=FMath::Frac(fall+.54f);
        for(int row=0;row<=7;row++){
            const float radius=row/7.f;
            for(int i=0;i<=cuts;i++){
                const float a=i*2*PI/cuts;
                const float d=radius*(1+.083f*FMath::Sin(3*a+j)+.077f*FMath::Sin(7*a));
                const V p=patch.p+V{FMath::Cos(a)*patch.axis.x,FMath::Sin(a)*patch.axis.z}*d;
                const auto at=Pos(p,.012f);
                const auto view=(eye-at).GetSafeNormal();
                const auto bisector=(view+(lamp-at).GetSafeNormal()).GetSafeNormal();
                const float wave=.046f*FMath::Sin(11*p.x-p.z*2+t);
                const float slope=.04f*FMath::Cos(8*p.z+3*p.x-.7f*t);
                const float shine=.41f*FMath::Pow(FMath::Clamp(float(bisector.Z+wave*bisector.X+slope*bisector.Y),0.f,1.f),105.f);
                const float reflection=FMath::Pow(1-FMath::Max(0.f,float(view.Z)),3.f);
                SeaSurface.Vertex(at,FLinearColor(.018f+.05f*reflection+.74f*shine,.059f+.075f*reflection+.59f*shine+wave*.67f,
                                                  .091f+.13f*reflection+.33f*shine+slope,row==7?0:.41f+.163f*reflection+.113f*shine));
            }
            if(row)SeaSurface.Row(cuts+1);
        }
        if(!ReduceMotion){
            if(fall<.46f&&!CouchView()){
                const float f=fall/.46f;
                Put("RJade",Pos(patch.p,6.9f*(1-f*f)+.014f),FRotator::ZeroRotator,FVector(.009,.009,.018+.061*f));
            }
            RippleCrest(patch.p,age/.482f,.56f,j);
        }
    }
    ReliquaryFootfalls(false);
}
