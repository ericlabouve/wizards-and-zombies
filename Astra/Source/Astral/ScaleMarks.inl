#include "ArmorContact.inl"
struct FSBStrike {
    FArmorContact Hit;
    FVector Point=FVector::ZeroVector,Axis=FVector::ZeroVector;
    FVector Origin=FVector::ZeroVector,Normal=FVector::ZeroVector;
    int Shell=0;
    bool Bound=false;
};
struct FSBArmor {
    FSBStrike Mark[5]{};
    FSBFrame Back,Chest;
    float Size=1,At=-100;
    void Follow(const FSBFrame* bones,float size,float now){
        Back=bones[0];Chest=bones[1];Size=size;At=now;
    }
    // Approximate two moving scales with overlapping spheres. The inner
    // breastplate and neck radii come from the dimensions of the rest mesh.
    // Solve once at the first drawn pose, never against the camera.
    void Bind(FSBStrike& mark,int victim,int round)const{
        const bool dragon=victim==4;
        const FVector aim=dragon?Chest.P:Chest.Point(FVector(.62,0,.99),Size);
        const FVector line=mark.Axis;
        float reach=0;
        auto test=[&](const FVector& center,float radius,int joint){
            const auto delta=center-aim;
            const float along=float(delta|line);
            const float remainder=FMath::Square(radius*Size)-float(delta.SizeSquared())+along*along;
            const float gap=FArmorContact::ShellDistance(along,remainder);
            if(gap>reach){reach=gap;mark.Shell=joint;}
        };
        if(dragon){
            test(Back.P,1.03f,0);
            test(Chest.Point(FVector(.36,0,.12),Size),round>=4?.565f:.477f,1);
        }else test(Chest.Point(FVector(0,0,.99),Size),.722f,1);
        const auto& bone=mark.Shell?Chest:Back;
        mark.Origin=aim+line*(reach+.023f*Size);
        mark.Normal=line;
        mark.Point=bone.Q.UnrotateVector(mark.Origin-bone.P);
        mark.Axis=bone.Q.UnrotateVector(line);
        mark.Bound=true;
    }
} SBArmor[5];

void ResetSurvivalMotion(){
    SBThreats={};SBLast=-1;SBPrev=-1;SBChestTime=-100;
    for(auto& armor:SBArmor)armor={};
    for(auto& pose:SBKeeper)pose={};
}
void SBRecordContact(const Night::Event& hit){
    const bool dragon=hit.type==Night::DragonHit;
    if(!dragon&&hit.type!=Night::Impact)return;
    const int index=dragon?4:KeeperAtImpact(hit.a);
    if(index<0||!(hit.size>0))return;
    if(!dragon&&G.trees[index].hurt<=0)return;
    const int caster=hit.who>=0&&hit.who<G.partySize()?hit.who:4;
    auto& mark=SBArmor[index].Mark[caster];
    if(!mark.Hit.Record(Time,hit.size,caster<4?G.party[caster].type:5))return;
    const auto aim=dragon?SurvivalContact():SurvivalKeeperContact(index);
    const auto source=caster<4?Pos(G.party[caster].p,1.36f):aim+FVector::UpVector;
    mark.Axis=(source-aim).GetSafeNormal();
    if(mark.Axis.IsNearlyZero())mark.Axis=FVector::UpVector;
    mark.Shell=1;mark.Bound=false;
}

// The light crawls over the moving shell while chips fall away in world
// space. One ribbon batch for all schools. Retain the reticle's clear center.
void SBSign(const FSBStrike& mark,const FSBFrame& bone,float t,float size,float force){
    const int school=mark.Hit.School;
    if(school<0||school>3)return;
    const auto center=bone.P+bone.Q.RotateVector(mark.Point);
    const auto facing=bone.Q.RotateVector(mark.Axis);
    const auto right=(facing^(FMath::Abs(facing.Z)>.94?FVector::RightVector:FVector::UpVector)).GetSafeNormal();
    const auto rise=right^facing;
    static const FLinearColor palette[]={{.09f,.76f,1,1},{1,.199f,.029f,1},{.144f,1,.32f,1},{.677f,.17f,1,1}};
    const auto bright=FMath::Lerp(palette[school],FLinearColor(1,.96f,.76f,1),.66f);
    const float intensity=(1-SBEase(.22f,1.f,t))*(ReduceFlashes?.35f:.91f);
    const float range=(.19f+.33f*force)*size*SBEase(-.045f,.43f,t);
    const int lobes=school==0?6:school==1?5:school==2?4:3;
    for(int k=0;k<lobes;k++){
        const float angle=6.2831853f*k/lobes+mark.Hit.Start*.79f;
        const auto axis=right*FMath::Cos(angle)+rise*FMath::Sin(angle);
        const auto tangent=facing^axis;
        // Frost spines, incandescent tears, unfolding leaves, hooked wisps.
        for(int j=0;j<=6;j++){
            const float u=float(j)/6;
            const float arch=FMath::Sin(u*PI);
            float lateral=0,width=.076f*arch;
            if(school==0)width+=j==4?.115f:0.f;
            if(school==1){lateral=(j%2?.12f:-.056f)*arch;width*=1.27f;}
            if(school==2){lateral=.20f*arch;width=.247f*arch;}
            if(school==3){lateral=.69f*arch*(1-t);width=.193f*arch;}
            const auto offset=(axis*(.044f+u)+tangent*lateral)*range;
            const auto p=center+offset+facing*(range*(.08f*arch-.117f*u*u));
            auto light=FMath::Lerp(bright,palette[school],u);
            light.A=intensity*(.94f-.39f*u);
            const auto edge=tangent*FMath::Max(width*range,.001f);
            auto rim=palette[school];rim.A=0;
            Plasma.Vertex(p-edge,rim);Plasma.Vertex(p,light);Plasma.Vertex(p+edge,rim);
            if(j)Plasma.Row(3);
        }
    }
}

void SBBurstArmor(){
    for(int i=0;i<5;i++){
        auto& armor=SBArmor[i];
        if(Time!=armor.At)continue;
        const float size=armor.Size;
        const bool close=SBFaceNear(armor.Chest.P,size);
        for(int caster=0;caster<5;++caster){
            auto& mark=armor.Mark[caster];
            if(!mark.Hit.Live(Time))continue;
            if(!mark.Bound)armor.Bind(mark,i,G.dragon.round);
            const bool detail=close&&caster<G.localPlayers&&!Fast;
            const float t=(Time-mark.Hit.Start)/FArmorContact::Span;
            const float force=.53f+.47f*SBEase(12,240,mark.Hit.Amount);
            if(detail)SBSign(mark,mark.Shell?armor.Chest:armor.Back,t,size,force);
            const auto normal=mark.Normal;
            const auto side=(normal^(FMath::Abs(normal.Z)>.94?FVector::RightVector:FVector::UpVector)).GetSafeNormal(),up=side^normal;
            const float weight=force*size*(ReduceFlashes?.66f:1.f);
            const int count=detail?9:Fast?3:5;
            for(int k=0;k<count;k++){
                const float a=k*2.4f+mark.Hit.Start*.79f;
                const auto dir=side*FMath::Cos(a)+up*FMath::Sin(a);
                const auto v=(dir*(.81f+.12f*(k%4))+normal*.57f)*weight;
                const auto arc=[&](float u){return mark.Origin+v*u-FVector::UpVector*(.57f*u*u);};
                const float scale=.79f*weight*(1-t);
                Ray(arc(FMath::Max(0.f,t-.21f)),arc(t),k%3?mark.Hit.School:5,1.48f*scale);
                if(k%3==0&&scale>.03f)
                    Put(i==4?"FXBasalt":"FXFrond",arc(t),FRotator(t*297,44*k,t*159),
                        FVector(.13*scale,.06*scale,.17*scale));
            }
        }
    }
}
