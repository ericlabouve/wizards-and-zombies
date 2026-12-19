#include "CentaurStride.inl"

struct FCentaurPass {
    FCentaurStride Track;
    float Heading=0,Watch=0,Impact=-100;
    struct FPrint {
        V Position{},Direction{};
        float Born=-100,Force=0;
        int Side=0;
    } Foot[8],Spray[6];
    int Next=0,NextHit=0;
    float Shove[Night::MaxDead]{};
} Rowan;

// Cast the horseshoe as a short open arc. The inner heel points the way
// Rowan was facing at actual hoof contact, even after a reverse or jump.
void CentaurTraces(int hue,float proximity){
    for(const auto& trail:Rowan.Foot){
        const float age=Time-trail.Born;
        if(age<0||age>=.43f)continue;
        const float t=age/.43f,fade=1-SBEase(.08f,1,t);
        const V axis=trail.Direction,side{-axis.z,axis.x};
        const float span=(.13f+.086f*t)*trail.Force;
        const FLinearColor gold(.94f,.58f,.13f,.71f*fade*(ReduceFlashes?.44f:1));
        auto edge=gold;edge.A=0;
        for(int j=0;j<=12;j++){
            const float angle=PI*(j/8.f-.75f);
            const V radial=axis*FMath::Cos(angle)+side*FMath::Sin(angle);
            const V sole=trail.Position+radial*span;
            Plasma.Vertex(Pos(sole-radial*.044f,.037f),edge);
            Plasma.Vertex(Pos(sole,.038f),gold);
            Plasma.Vertex(Pos(sole+radial*.044f,.037f),edge);
            if(j)Plasma.Row(3);
        }
        for(int k=0;k<(Fast?1:4);k++){
            const V chip=trail.Position-axis*(t*(.24f+.096f*k))+side*(trail.Side*t*(k*.12f-.17f));
            const float size=(.015f+.003f*k)*trail.Force*fade;
            Put(Gems(k%2?5:hue),Pos(chip,.035f+t*(1.f-t)*(.55f+.18f*k)),FRotator(k*21,t*187,k*43),
                FVector(size,size,size*2));
        }
    }
    for(auto& spray:Rowan.Spray){
        const float age=Time-spray.Born;
        if(age<0||age>.38f)continue;
        const float t=age/.38f;
        const V right{-spray.Direction.z,spray.Direction.x};
        for(int i=0;i<(Fast?4:9);i++){
            const float t0=FMath::Max(0.f,t-.19f);
            const auto path=[&](float u){
                const V pt=spray.Position+(spray.Direction*(.45f+.13f*i)+right*(.26f*FMath::Sin(i*2.4f)))*(spray.Force*u);
                return Pos(pt,.73f+u*(1-u)*(1.9f+.31f*i)-.6f*u);
            };
            Ray(path(t0),path(t),i%2?hue:5,.96f*(1-t));
        }
    }
    if(Rowan.Track.Distance<=0)return;
    for(int j=0;j<Night::MaxDead;++j){
        const auto& m=G.dead[j].mind;
        if(m.stampedeAfter==Rowan.Shove[j])continue;
        Rowan.Shove[j]=m.stampedeAfter;
        if(m.shoveLeft<=0||m.stampedeAfter<=G.age||m.shove.dot(m.shove)<.001f)continue;
        // Do not mistake a spell, third-party shove or an old stampede from
        // a previous rider for this one. The trample sets both timestamps.
        if(FMath::Abs(m.stampedeAfter-G.age-.85f+Sim::ShoveTime-m.shoveLeft)>.12f)continue;
        auto& burst=Rowan.Spray[(Rowan.NextHit++)%6];
        burst={G.dead[j].p,m.shove.unit(),Time,FMath::Clamp(m.shove.length()/2.6f,.34f,1.f),0};
        if(Time-Rowan.Impact>.12f&&proximity>.03f){
            SoundStage.Cue(TEXT("xtread"),.4f*proximity);Rowan.Impact=Time;
        }
    }
}

float CentaurPass(bool reset,float dt){
    if(Passage()||(!G.centaurVisible()&&!G.centaur.riding)){
        Rowan.Track.Rider=-2;
        return 0;
    }
    auto& track=Rowan.Track;
    const int rider=G.centaur.riding&&G.mountOwner>=0&&G.mountOwner<G.partySize()?G.mountOwner:-1;
    const auto where=G.centaurPosition();
    const bool fresh=track.Update(where,G.age,rider,reset);
    const float aim=Yaw(G.centaur.dir);
    if(fresh){
        Rowan.Heading=aim;Rowan.Watch=0;Rowan.Impact=-100;
        for(auto& foot:Rowan.Foot)foot={};
        for(auto& hit:Rowan.Spray)hit={};
        for(int i=0;i<Night::MaxDead;i++)Rowan.Shove[i]=G.dead[i].mind.stampedeAfter;
    }
    const auto approach=G.party[Seat].p-where;
    const float proximity=1-SBEase(4,22,approach.length());
    const float gaze=rider<0&&approach.dot(approach)<37.f?
        FMath::Clamp(FMath::FindDeltaAngleDegrees(aim,Yaw(approach)),-37.f,37.f):0.f;
    Rowan.Heading=FMath::FixedTurn(Rowan.Heading,aim,540.f*dt);
    Rowan.Watch+=(gaze-Rowan.Watch)*(1-FMath::Exp(-5*dt));
    const float pace=track.Gait(),gallop=track.Gallop(),angle=track.Stride*2*PI;
    const float sway=FMath::Sin(angle),idle=FMath::Sin(Time*1.85f);
    const float bob=pace*(-.083f+.042f*sway+.014f*FMath::Cos(2*angle))+.005f*idle*(1-pace);
    const float jump=rider>=0?G.player(rider).jumpHeight:0.f;
    const V axis=Forward(Rowan.Heading);
    const float slope=FMath::Atan(.5f*(Height(where+axis)-Height(where-axis)));
    const FQuat facing=Rotary(FMath::RadiansToDegrees(slope),Rowan.Heading);
    const FVector* b=Bind[7];
    const FVector foot=Pos(where,bob+jump);
    const auto pivot=[&](int j){return foot+facing.RotateVector(b[j]);};
    const FQuat chest=Rotary(-2.-pace*(4.5+2.2*sway),0,pace*1.8*FMath::Cos(angle));
    Emit(Part[7][0],pivot(0),facing);
    Emit(Part[7][3],pivot(3),facing*chest);
    Emit(Part[7][1],pivot(3)+facing.RotateVector(chest.RotateVector(b[1]-b[3])),
         facing*chest*Rotary(2.+1.8*idle+2.4*sway*pace,Rowan.Watch+FMath::Sin(Time*.9f)*3.f));
    Emit(Part[7][2],pivot(2),facing*Rotary(-2.-pace*(16.+5.*sway),
         6.*FMath::Sin(Time*1.4f)+6.*pace*FMath::Sin(Time*2.3f),4.*sway*pace));
    for(int k=0;k<4;k++){
        const int j=4+2*k;
        const auto gait=track.Sample(k);
        const bool front=k<2;
        const int side=k%2?-1:1;
        // Heel and toe are the actual extremities of A7_5, 7, 9 and 11
        // in joint space. Fit both against the sloping Pyre terrain.
        const FVector tip=b[j+1]+FVector(front?.26:.099,.012*side,-b[j+1].Z);
        const FVector heel=b[j+1]+FVector(front?-.031:-.182,.012*side,-b[j+1].Z);
        FSBFrame hip,knee;
        hip.Rest=b[j];hip.P=pivot(j);hip.Q=facing;
        knee.Rest=b[j+1];knee.P=pivot(j+1);knee.Q=facing;
        const auto goal=Pos(where)+facing.RotateVector((tip+heel)*.5+FVector(gait.Reach,0,0));
        const auto pole=facing.RotateVector(FVector(front?1:-1,.026*side,0));
        SBSole(hip,knee,pole,goal,tip,heel,1,.006f+jump+gait.Lift,1);
        Emit(Part[7][j],hip.P,hip.Q);
        Emit(Part[7][j+1],knee.P,knee.Q);
        if(!gait.Landed||jump>.02f||proximity<=.02f)continue;
        if(gallop>.08f){
            const auto contact=knee.Point((tip+heel)*.5-knee.Rest,1);
            auto& print=Rowan.Foot[(Rowan.Next++)%8];
            print={{float(contact.Y),float(-contact.X)},axis,Time,.66f+.34f*gallop,side};
        }
        if(k!=1)SoundStage.Cue(k==0?TEXT("xtread"):TEXT("sstep"),proximity*pace*(k==0?.16f:.115f));
    }
    if(rider>=0)CentaurTraces(G.party[rider].type,proximity);
    return bob;
}
