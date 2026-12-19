// A viewer-local boom. No replicated poses, slowdown or changes to the shot
// ray. The lock reticle follows the selected socket after wall correction.
struct FFollowRig{
    float Range=4.75f, Arm=0, Clearance=1, Field=80, Lift=0, Bank=0, Last=-1;
    float Thump=0, Side=0, Punch=0, Slip=0, Hurt=0, Crowd=0;
    float OrbitSide=0,ImpactTime=0,DrawIn=0;
    // Retain the last contact through the finisher, even on a killing hit.
    FVector CounterAim{};
    float CounterSide=0,CounterMix=0,CounterHold=0;
    bool Set=false;
} RigView;
void DirectorEvent(int Index){
    const auto& e=G.events[Index];
    if(Menu||Cinema()||InGamePanel||ReduceMotion)return;
    auto& rig=RigView;
    if(e.who==Seat){
        if(!PartyActive()&&!Test&&!G.counterActive()&&(e.type==Night::Parry||e.type==Night::PerfectDodge))
            rig.ImpactTime=e.type==Night::Parry?.061f:.17f;
        if(e.type==Night::Hit){
            const V forward=Forward(Bearing);
            rig.Side=(e.a-e.b).dot(V{-forward.z,forward.x})>=0?1.f:-1.f;
            rig.Thump=FMath::Max(rig.Thump,FMath::Clamp(e.size*.032f,.26f,1.f));
            rig.Hurt=.34f;
        }else if(e.type==Night::Parry||e.type==Night::BreakPoint||e.type==Night::Stagger){
            // A primary can stagger several targets in its release tick.
            // Don't reintroduce recoil through the secondary hit events.
            if(e.type!=Night::Parry){
                for(int i=Index-1;i>=0;--i){
                    const auto& prior=G.events[i];
                    if(prior.who!=Seat)continue;
                    if(prior.type==Night::Parry)break;
                    if(prior.type==Night::Release){
                        if(prior.slot==0)return;
                        break;
                    }
                }
            }
            rig.Thump=FMath::Max(rig.Thump,e.type==Night::Stagger?.32f:.74f);
            rig.Punch=.67f;
        }else if(e.type==Night::PerfectDodge){
            rig.Slip=1;rig.Punch=.3f;
        }
    }
    if(e.type==Night::MotherLanded||e.type==Night::SaltBreak||e.type==Night::BoulderImpact||
       e.type==Night::DragonClaw||e.type==Night::DragonWake){
        const float near=1-FMath::Clamp((e.a-G.party[Seat].p).length()/24.f,0.f,1.f);
        rig.Thump=FMath::Max(rig.Thump,.94f*near);
    }
}
float OpenBoom(V origin,FVector end)const{
    const V offset=V{float(end.Y),float(-end.X)}-origin;
    // Basalt columns and roots overhang the wall footprint. Leave enough
    // clearance for the edge of the camera near plane at a wide FOV.
    const float margin=G.map==4?.19f:G.map==1?.79f:.40f;
    const float radius=G.clear(origin,origin,margin)?margin:.19f;
    auto clearEye=[&](V p){
        const float edge=G.mapLimit()-margin;
        return (G.map==4||(FMath::Abs(p.x)<edge&&FMath::Abs(p.z)<edge))&&G.clear(origin,p,radius);
    };
    if(clearEye(origin+offset))return 1;
    // Find the longest clear fraction, not a discrete step along the old
    // rear axis. This includes the shoulder shift and the execution orbit.
    float lo=0,hi=1;
    for(int i=0;i<8;++i){
        const float mid=(lo+hi)*.5f;
        if(clearEye(origin+offset*mid))lo=mid;else hi=mid;
    }
    return lo;
}
void DirectFollow(float dt,FVector pivot,FVector& eye,FRotator& rot,float& fov){
    const auto& actor=G.party[Seat];
    const auto& state=G.player(Seat);
    const auto& stride=WizardMotion[Seat];
    auto& rig=RigView;
    const bool first=LiveFirst();
    const bool steady=ReduceMotion;
    const bool framing=Framing&&!first;
    const bool moving=!steady&&!first;
    const float mirror=LeftRig?-1.f:1.f;
    const bool firstSample=!rig.Set||Time<rig.Last||Time-rig.Last>.3f;
    const float tick=Paused?0.f:dt;
    const float smooth=firstSample||Damping==0?1.f:1-FMath::Exp(-tick*60.f/(1+Damping*1.1f));
    if(firstSample||steady){
        rig.Thump=rig.Hurt=rig.Punch=rig.Slip=rig.Bank=0;
        rig.Crowd=0;
    }
    rig.Set=true;rig.Last=Time;
    FVector mark;
    const bool tracked=FocusContact(mark);
    const bool boss=tracked&&state.target==Night::MaxDead;
    const float reach=boss?float(FVector::Dist2D(pivot,mark)):100;
    const float close=1-FMath::SmoothStep(4.f,16.f,reach);
    // Ease back to neutral without overshoot, even at zero camera damping.
    // Keep the reticle, shoulder and lens fixed during repeat casts.
    if(firstSample||!moving||tracked)rig.DrawIn=0;
    if(moving&&!tracked){
        const float draw=.06f*FMath::SmoothStep(Sim::ChargeStart,Sim::MaxCharge,ChargeHeld(Seat));
        rig.DrawIn+=(draw-rig.DrawIn)*(1.f-FMath::Exp(-tick*8.f));
    }
    const float air=moving?stride.Air:0.f;
    const float dodge=steady?0.f:FMath::Sin(PI*FMath::Clamp(state.dodgeLeft/.28f,0.f,1.f));
    int attackers=0;
    if(framing&&!steady)for(const auto& enemy:G.dead){
        if(enemy.hp<=0||enemy.entrySlot||enemy.pact)continue;
        const auto delta=enemy.p-actor.p;
        if(delta.dot(delta)<42.f)++attackers;
    }
    rig.Crowd+=(FMath::Clamp((attackers-2)*.25f,0.f,1.f)-rig.Crowd)*smooth;
    const float crowd=steady?0.f:rig.Crowd;
    const float run=moving?stride.Run:0.f;
    const float move=moving?FMath::SmoothStep(.1f,2.f,stride.Speed):0.f;
    float dist=4.42f+.29f*move+.43f*run+.54f*air;
    if(Focus)dist=steady?4.45f:3.81f;
    if(framing&&boss&&!steady)dist+=.62f+1.75f*close;
    dist=FMath::Max(2.35f,dist*(Boom*.1f)+1.18f*crowd+.49f*dodge-.58f*rig.Punch);
    const bool seated=!first&&G.mounted(Seat);
    // The saddle already raises the pivot. Leave room for the horse above
    // the spell bar without tilting the reticle away from the line of fire.
    if(seated)dist+=Focus?1.55f:3.05f;
    rig.Range+=(dist-rig.Range)*smooth;
    const float lateral=framing&&tracked?mirror*.97f:0.f;
    rig.Arm+=(lateral-rig.Arm)*smooth;
    rig.Bank+=((moving?-2.5f*stride.Lateral*air:0.f)-rig.Bank)*smooth;
    const float rise=first?-.28f:.62f+crowd*.51f-air*.54f+(seated?-.58f:0.f);
    rig.Lift+=(rise-rig.Lift)*(first?1.f:smooth);
    const float drift=rig.Thump*(steady?0.f:Rumble*.1f);
    const float beat=FMath::Sin(Time*72.f);
    const float kick=drift*(first?.27f:1.f);
    if(first){
        eye=pivot+FVector(-EyePreview.Offset.z,EyePreview.Offset.x,-.28f);
    }else{
        const FVector side=FRotator(0,Bearing+90,0).Vector();
        // Keep the feet above the terrain when tracking a high, close head.
        const float boomPitch=tracked?FMath::Min(float(rot.Pitch),7.f):float(rot.Pitch);
        const FVector backward=-FRotator(boomPitch,rot.Yaw,0).Vector();
        eye=pivot+backward*rig.Range+side*rig.Arm+FVector(0,0,rig.Lift);
        if(moving){
            eye-=FVector(-state.dodgeDir.z,state.dodgeDir.x,0)*(.61f*dodge);
            eye.Z-=.45f*state.jumpHeight;
        }
        eye+=side*(kick*rig.Side*.096f)+FVector(0,0,kick*beat*.146f);
    }
    float ideal=Focus?(steady?69.f:57.f):80.f;
    if(DynamicField&&!steady){
        ideal+=4*run+6*air+6*crowd-6*rig.Punch+7*rig.Slip+3*dodge;
        if(boss&&Framing)ideal+=8+18*close;
    }
    FVector frameTarget=FVector::ZeroVector;
    float arcBlend=0;
    if(state.executeLeft<=0||firstSample)rig.OrbitSide=0;
    const auto& chain=state.counterChain;
    const bool inCounter=chain.left>0;
    if(first||steady||!Framing||firstSample){
        rig.CounterMix=rig.CounterHold=rig.CounterSide=0;
    }else if(inCounter){
        const V at=G.targetPoint(chain.source);
        const FVector contact=chain.source==Night::MaxDead?BossContact(at):Pos(at,1.66f);
        const FVector shoulder=Pos(actor.p,1.24f+state.jumpHeight);
        if(!rig.CounterMix)rig.CounterAim=contact;
        else rig.CounterAim=FMath::Lerp(rig.CounterAim,contact,1.f-FMath::Exp(-tick*20));
        rig.CounterMix=FMath::Min(1.f,rig.CounterMix+tick/(.44f*Sim::CounterSpeed));
        rig.CounterHold=.09f;
        if(!rig.CounterSide){
            // Commit to one side. Favor an unobstructed two-shot with
            // the smallest yaw change, independent of the focus lock.
            const float heading=Yaw(at-actor.p);
            auto score=[&](float sign){
                const FRotator angle(-10,heading+sign*62,0);
                const FVector end=(shoulder+contact)*.5-angle.Vector()*(3.3+.46*FVector::Dist(shoulder,contact));
                return OpenBoom(actor.p,end)+.6f*OpenBoom(at,end)
                    -.002f*FMath::Abs(FMath::FindDeltaAngleDegrees(Bearing,float(angle.Yaw)));
            };
            rig.CounterSide=score(mirror)+.015f>=score(-mirror)?mirror:-mirror;
        }
    }else{
        // Hold the two-shot until the last fragments reach the attacker.
        if(rig.CounterMix>0&&ShowingAegis(Seat))rig.CounterHold=.04f;
        rig.CounterHold=FMath::Max(0.f,rig.CounterHold-tick);
        if(!rig.CounterHold)rig.CounterMix=FMath::Max(0.f,rig.CounterMix-tick/.36f);
        if(!rig.CounterMix)rig.CounterSide=0;
    }
    if(rig.CounterMix>0){
        const FVector shoulder=Pos(actor.p,1.24f+state.jumpHeight);
        const FVector gap=rig.CounterAim-shoulder;
        const float span=float(gap.Size());
        frameTarget=shoulder+gap*.5;
        const float heading=float(gap.Rotation().Yaw)+rig.CounterSide*(59.f+7.f*rig.CounterMix);
        // Longer encounters need extra room on the near shoulder.
        const float range=2.72f+.57f*span+.32f*FMath::Max(0.f,span-3.f);
        const FVector orbit=frameTarget-FRotator(-11,heading,0).Vector()*range;
        arcBlend=FMath::SmoothStep(0.f,1.f,rig.CounterMix);
        // Sweep along an arc instead of passing through the wizard when
        // the attack came from behind. The normal wall check still applies.
        const FVector from=eye-pivot,to=orbit-pivot;
        const auto turn=FQuat::Slerp(from.Rotation().Quaternion(),to.Rotation().Quaternion(),arcBlend);
        eye=pivot+turn.GetForwardVector()*FMath::Lerp(from.Size(),to.Size(),double(arcBlend));
        if(DynamicField)ideal+=(69.f-ideal)*arcBlend;
    }else if(!first&&ExecutionView&&!steady&&state.executeLeft>0){
        // Start with the actual pair, hold the side with most clearance
        // for the orbit, then blend back before control returns.
        const float t=FMath::Clamp(1-state.executeLeft/1.15f,0.f,1.f);
        const FVector victim=Pos(state.executionPoint,1.72f);
        frameTarget=(victim+Pos(actor.p,1.26f))*.5;
        const float heading=Yaw(state.executionPoint-actor.p);
        auto endAt=[&](float sign,float degrees){
            return frameTarget-FRotator(-12,heading+degrees*sign,0).Vector()*4.53;
        };
        if(rig.OrbitSide==0){
            // Score both shoulders once. Crossing the line of action in
            // response to a moving bystander would be more distracting.
            auto clearance=[&](float sign){
                const FVector pos=endAt(sign,68);
                float score=OpenBoom(actor.p,pos);
                const V camera{float(pos.Y),float(-pos.X)};
                const V mid=(actor.p+state.executionPoint)*.5f;
                const V line=camera-mid;
                const float span=FMath::Max(.01f,line.dot(line));
                auto weight=[&](const Night::Actor& other){
                    const V delta=other.p-mid;
                    const float along=delta.dot(line)/span;
                    if(along<.12f||along>1.2f||other.hp<=0)return;
                    score-=.4f*(1-FMath::SmoothStep(.38f,1.63f,(delta-line*along).length()));
                };
                for(const auto& other:G.dead)weight(other);
                for(int i=0;i<G.partySize();i++)if(i!=Seat)weight(G.party[i]);
                return score;
            };
            rig.OrbitSide=clearance(mirror)+.03f>=clearance(-mirror)?mirror:-mirror;
        }
        const float side=rig.OrbitSide;
        const FVector orbit=endAt(side,43+54*t);
        arcBlend=FMath::SmoothStep(0.f,.2f,t)*(1-FMath::SmoothStep(.74f,1.f,t));
        arcBlend*=FMath::SmoothStep(.35f,.83f,OpenBoom(actor.p,orbit));
        eye=FMath::Lerp(eye,orbit,arcBlend);
        if(DynamicField)ideal+=(65.f-ideal)*arcBlend;
    }
    if(!first){
        // A pillar may be between the off-centre lens and the target even
        // though the player has line of sight. Collapse the arm first.
        if(tracked&&arcBlend==0&&rig.Arm!=0){
            const V to=G.focusPoint(Seat,state.target);
            if(!G.clear({float(eye.Y),float(-eye.X)},to,.08f))
                eye-=FRotator(0,Bearing+90,0).Vector()*rig.Arm;
        }
        const float allowed=OpenBoom(actor.p,eye);
        if(firstSample)rig.Clearance=allowed;
        rig.Clearance=FMath::Min(allowed,rig.Clearance+tick*2.85f);
        eye=FMath::Lerp(pivot,eye,rig.Clearance);
        // Resolve wall clipping against a stable boom. Feeding the draw
        // through the discrete clearance search can make the eye jump back.
        eye+=rot.Vector()*(rig.DrawIn*rig.Clearance*(1.f-arcBlend));
        eye.Z=FMath::Max(eye.Z,double(Height({float(eye.Y),float(-eye.X)}))+.34);
    }
    if(tracked){
        const auto sight=(mark-eye).Rotation();
        const float yawError=FMath::Abs(FMath::FindDeltaAngleDegrees(float(rot.Yaw),float(sight.Yaw)));
        // Avoid a snap on the last 18 degrees of a wide target change.
        const float snap=1-FMath::SmoothStep(15.f,38.f,yawError);
        if(snap>=1.f)rot=sight;
        else if(snap>0.f)rot=FQuat::Slerp(rot.Quaternion(),sight.Quaternion(),snap).Rotator();
    }
    if(arcBlend>0){
        rot=FQuat::Slerp(rot.Quaternion(),(frameTarget-eye).Rotation().Quaternion(),arcBlend).Rotator();
    }
    rot.Roll+=rig.Bank+kick*rig.Side*1.15f;
    if(!tracked)rot.Pitch+=kick*(.74f*beat+1.16f);
    rig.Field+=(FMath::Clamp(ideal,48.f,102.f)-rig.Field)*smooth;
    fov=rig.Field;
    const float decay=FMath::Exp(-tick*9);
    rig.Thump*=decay;rig.Punch*=decay;rig.Slip*=FMath::Exp(-tick*5);
    rig.Hurt=FMath::Max(0.f,rig.Hurt-tick);
    auto& post=Lens->GetCameraComponent()->PostProcessSettings;
    const float faint=1-FMath::SmoothStep(.06f,.28f,actor.hp/FMath::Max(1.f,actor.maxHp));
    post.VignetteIntensity=.38f+faint*.20f+(steady?0.f:rig.Slip*.23f+rig.Hurt*.36f);
    const double sat=1.-faint*.29;
    post.ColorSaturation=FVector4(sat,sat,sat,1.);
}
