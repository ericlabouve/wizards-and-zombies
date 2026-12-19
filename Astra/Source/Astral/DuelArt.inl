// Short-lived presentation sampled from canonical events. Keep a separate
// bounded list so a busy horde cannot consume a wizard's final gesture.
struct FDuelBeat {Night::Event Hit;float Begin,Span;int School;bool Struck;FVector Contact{};};
TArray<FDuelBeat> DuelVFX;
float LastWarning=0,CounterResultUntil=0;
FString CounterResult;
void CombatRumble(float strength,float duration){
    if(!ReduceMotion&&!Paused&&!Menu&&PC&&PC->IsLocalController()&&!Test)
        PC->PlayDynamicForceFeedback(strength,duration,true,true,true,true);
}
bool RecordDuel(const Night::Event& e){
    if((e.type<Night::Evade||e.type>Night::BreakPoint)&&e.type!=Night::CounterHit&&e.type!=Night::CounterMiss)return false;
    if(Menu||Cinema()||e.who<0||e.who>=G.localPlayers)return true;
    const bool local=e.who==Seat;
    const int school=G.party[e.who].type&3;
    if(e.type==Night::CounterMiss){
        if(local){
            CounterResult=FString::Printf(TEXT("%d / %d   ·   %d%% blocked   ·   −%.1f HP"),e.slot,e.combo,FMath::RoundToInt(100.f*e.slot/e.combo),e.size);CounterResultUntil=Time+1.7f;
            SoundStage.Cue(TEXT("shit"),.19f);
        }
        return true;
    }
    if(DuelVFX.Num()>=40)DuelVFX.RemoveAt(0,1,EAllowShrinking::No);
    DuelVFX.Add({e,Time,e.type==Night::CounterHit?(e.size==e.combo?.54f:.115f):e.type==Night::Execute?1.15f:e.type==Night::Evade?.49f:.58f,school,false});
    auto& s=SoundStage;
    const float volume=local?.6f:.34f/(1.f+(e.a-G.party[Seat].p).length()*.16f);
    switch(e.type){
        case Night::CounterHit:
            // ContactAt reads the current tick only. Keep the impact on
            // the struck body even after the next tick clears contactMask.
            DuelVFX.Last().Contact=e.slot==Night::MaxDead?BossContact(e.b):ContactAt(e.b);
            if(DuelVFX.Last().Contact.IsNearlyZero())DuelVFX.Last().Contact=Pos(e.b,1.85f);
            s.Cue(e.size==e.combo?TEXT("sburst"):int(e.size)%2?TEXT("spearl"):TEXT("srift"),volume);
            if(local){
                CombatRumble(e.size==e.combo?.69f:.26f,e.size==e.combo?.16f:.056f);
                if(e.size==e.combo){CounterResult=FString::Printf(TEXT("Perfect counter   ·   %d / %d"),e.combo,e.combo);CounterResultUntil=Time+1.2f;}
            }
            break;
        case Night::Evade:s.Cue(TEXT("srift"),volume*.59f);break;
        case Night::Parry:s.Cue(TEXT("stoll"),volume);s.Cue(TEXT("scrack"),volume*.82f);
            if(local){if(!G.player(Seat).counterChain.left)Notify(TEXT("Parried   ·   100% blocked"));CombatRumble(.56f,.115f);} break;
        case Night::PerfectDodge:s.Cue(TEXT("spearl"),volume);
            if(local){Notify(TEXT("Perfect dodge   ·   +12 mana"));CombatRumble(.23f,.08f);}break;
        case Night::Stagger:s.Cue(TEXT("scrack"),volume*.64f);break;
        case Night::BreakPoint:s.Cue(TEXT("sburst"),volume);
            if(local){Notify(e.slot==1?TEXT("Eye shattered"):TEXT("Limb broken"));CombatRumble(.66f,.17f);}break;
        case Night::Execute:s.Cue(TEXT("srift"),volume);
            if(local)Notify(TEXT("Execution   ·   Health and mana restored"));
            break;
    }
    return true;
}
void DuelArt(){
    const FVector up=FVector::UpVector;
    const float glare=ReduceFlashes?.33f:.82f;
    const auto& local=G.party[Seat];
    // Draw the committed arc on the walkable surface, ending exactly at
    // the range and angle of the simulation's swipe. Shrink the inner line.
    for(const auto& enemy:G.dead){
        const float left=enemy.mind.swipeLeft;
        if(left<=0||enemy.hp<=0||enemy.pact||(enemy.p-local.p).length()>10.f)continue;
        const bool urgent=enemy.mind.victim==Seat;
        const float duration=Sim::swipeWindup(enemy);
        const float t=FMath::Clamp(1-left/duration,0.f,1.f);
        const float arc=FMath::RadiansToDegrees(FMath::Acos(Sim::swipeCos(enemy)));
        const float reach=Sim::swipeReach(enemy);
        if(urgent&&left>duration-.09f&&Time>LastWarning){
            LastWarning=Time+.18f;
            SoundStage.Cue(enemy.type==2?TEXT("stoll"):TEXT("shit"),enemy.mind.combo?.30f:.20f);
        }
        const float turn=Yaw(enemy.dir);
        FVector prev;
        for(int k=0;k<=16;k++){
            const auto delta=Forward(turn-arc+2*arc*k/16);
            FVector edge=Pos(enemy.p+delta*reach,.086f);
            if(k)Ray(prev,edge,urgent?5:1,urgent?1.25f:.67f);
            prev=edge;
            if(!k||k==16)Ray(Pos(enemy.p,.086f),edge,5,.6f);
            Plasma.Vertex(edge,FLinearColor(1,.42,.05,urgent?.46f:.1f));
            Plasma.Vertex(Pos(enemy.p+delta*(reach*t),.09f),FLinearColor(1,.19,.02,.02));
            if(k)Plasma.Row(2);
        }
    }
    if(G.dragonTarget()&&G.dragon.round>=1&&G.dragon.round<=6){
        // A scar on each broken socket and a living light in the exposed
        // core make target state legible even when the player is unlocked.
        for(int body=0;body<1+int(G.twinsApart());++body){
            const V at=body?G.court.twin:G.dragon.p;
            for(int mark=1;mark<=3;++mark){
                if(mark==3?G.court.staggerLeft<=0:!(G.court.brokenMask&(1<<mark)))continue;
                const FVector center=BossContact(at,mark);
                if(mark==3){
                    Orb(center,.45f+.046f*FMath::Sin(Time*10),0,glare);
                    Band(center,.6f,6,FRotator(90,Yaw(at-local.p),0),1.6f);
                }else for(int i=0;i<5;++i){
                    const float angle=i*2.4f;
                    const float age=FMath::Frac(Time*.86f+i*.2f);
                    const FVector spot=center+FVector(.14*FMath::Sin(angle),.14*FMath::Cos(angle),age*.69);
                    Put(Gems(1),spot,FRotator(0,angle*57,35),FVector(.032,.032,.115)*(1-age));
                }
            }
        }
    }
    for(int who=0;who<G.localPlayers;++who){
        const auto& p=G.player(who);
        if(p.parryLeft<=0||G.party[who].hp<=0)continue;
        const auto& a=G.party[who];
        const FVector centre=Pos(a.p+a.dir*.76f,1.27f+p.jumpHeight);
        const float radius=.55f+.38f*FMath::Sin(PI*p.parryLeft/.25f);
        const FRotator facing(90,Yaw(a.dir),0);
        Band(centre,radius,5,facing,1.6f);
        Band(centre,radius*.83f,a.type,facing,.88f);
        const FVector across(a.dir.x,a.dir.z,0);
        for(int i=0;i<8;++i){
            const float angle=i*PI/4+Time*2.f;
            Put(Gems(5),centre+(up*FMath::Cos(angle)+across*FMath::Sin(angle))*radius,
                FRotator(0,Yaw(a.dir),-angle*57.296f),FVector(.033,.045,.105));
        }
    }
    for(int idx=DuelVFX.Num()-1;idx>=0;--idx){
        auto& fx=DuelVFX[idx];
        const auto& e=fx.Hit;
        const int s=fx.School;
        const float t=(Time-fx.Begin)/fx.Span;
        if(t>=1||t<0){DuelVFX.RemoveAtSwap(idx,1,EAllowShrinking::No);continue;}
        const float fade=1-t;
        const FVector foot=Pos(e.b,.10f),source=Pos(e.a,1.18f);
        FVector target=foot+up*(e.slot==2?1.47:1.04);
        const auto radial=[](float angle){return FVector(FMath::Cos(angle),FMath::Sin(angle),0.);};
        if(e.type==Night::CounterHit){
            // Seal the foe with one cut per beat in a plane facing the caster.
            // The last stroke bursts into the wizard's own school of magic.
            const bool final=e.size==e.combo;
            const FVector tip=WandPoint[e.who];
            ChargedShot(tip.IsNearlyZero()?source:tip,fx.Contact,s,e.who,final?1.f:.42f,t);
            // Trace the seal just above the surface of the armor. At
            // point-blank range keep it within the first-person field of view.
            const bool guardian=e.slot==Night::MaxDead;
            const float distance=(e.b-e.a).length();
            const bool inHands=e.who==Eyes&&distance<2.75f;
            const FRotator facing(inHands?Look:0.f,inHands?Bearing:Yaw(e.b-e.a),0);
            const float gap=FMath::Min(guardian?1.1f:.7f,.5f*distance);
            // When a brute leans over the camera, open the rune between
            // the hands. The bolt still travels to the real contact point.
            const FVector centre=inHands?
                Pos(local.p,1.67f+G.player(Seat).jumpHeight+WizardLift(Seat)+G.riderLift(Seat))+facing.Vector()*.42:
                fx.Contact-facing.Vector()*gap;
            const FVector across=facing.RotateVector(FVector::RightVector);
            const FVector vertical=facing.RotateVector(up);
            const float lens=inHands?(guardian?.06f:.09f):e.who==Eyes?FMath::Clamp((distance-gap)*.24f,.11f,1.f):1.f;
            const float radius=(guardian?1.22f:.82f)*lens*(final?1.f+.48f*t:1.f);
            const float weight=glare*fade*FMath::Sqrt(lens);
            auto spoke=[&](float angle){return vertical*FMath::Cos(angle)+across*FMath::Sin(angle);};
            const float stroke=FMath::SmoothStep(.04f,.36f,t);
            for(int k=0;k<int(e.size);k++){
                const auto a=centre+spoke(k*2*PI/e.combo)*radius;
                const auto b=centre+spoke((k+1)*2*PI/e.combo)*radius;
                const auto end=FMath::Lerp(a,b,k+1==int(e.size)?stroke:1.f);
                Ray(a,end,k+1==int(e.size)?5:s,weight*3.7f);
                Put(Gems(5),end,FRotator(0,Yaw(e.b-e.a),t*150),FVector(.055,.055,.15)*(fade*lens));
            }
            if(final){
                Band(centre,radius*(.61f+t),5,FRotator(90+facing.Pitch,facing.Yaw,0),2.5f*weight);
                const float burst=FMath::SmoothStep(.23f,.95f,t);
                for(int k=0;k<(Fast?12:24);k++){
                    const FVector dir=spoke(k*2.4f);
                    const FVector spark=centre+dir*radius*(.4f+burst*(.84f+.21f*(k%4)));
                    Ray(spark,spark+dir*(.32f*fade*lens),k%3?s:5,weight*2.f);
                }
            }
            continue;
        }
        if(e.type==Night::Evade){
            // Follow the actual slide, including walls. Crystals fan out,
            // embers rise, leaves spiral, and the veil draws a ghost mask.
            const FVector end=Pos(G.party[e.who].p,.04f);
            const FVector origin=Pos(e.a,.04f);
            const int pieces=Fast?13:24;
            for(int j=0;j<pieces;j++){
                const float f=(j+.5f)/pieces;
                const float spin=2.4f*j+t*(s==2?9:3);
                const float r=(.055f+.132f*FMath::Sin(f*PI))*fade;
                const FVector at=FMath::Lerp(origin,end,f)+radial(spin)*(.27+t*.29)+
                    up*(.22+.99*FMath::Abs(FMath::Sin(j*7.f))+t*(s==1?1.5:.43));
                if(s==2)Put("FXFrond",at,FRotator(t*180,spin*57,j*77),FVector(r*1.67f));
                else Put(ChargePetal(s),at,FRotator(s==0?spin*16:0,spin*57,t*130),FVector(r*.56,r*.67,r*(s==0?2.3:1.1)));
            }
            if(s==3){
                Put("FXMask",origin+up*(1.52+t*.45),FRotator(0,Yaw(e.b-e.a),-t*17),FVector(.87f*fade));
                for(int j=0;j<5;++j)Orb(origin+up*(.37+j*.207)+radial(j)*.14,.38f*fade,3,glare*.42f);
            }
            if(s==1)for(int j=1;j<=5;++j)Put("FXTorch",FMath::Lerp(origin,end,j*.17f),FRotator(0,j*73,0),FVector(.56f*fade));
            if(s==0)Band(origin,.35f+t*.74f,0,FRotator::ZeroRotator,fade*2);
            continue;
        }
        if(e.type==Night::Execute){
            const float impact=FMath::SmoothStep(.38f,.68f,t);
            const float draw=FMath::SmoothStep(0.f,.42f,t);
            const float close=1-FMath::SmoothStep(.71f,1.f,t);
            const float envelope=draw*close;
            const FVector tip=WandPoint[e.who];
            if(!fx.Struck&&t>=.54f){
                fx.Struck=true;
                const TCHAR* sounds[]={TEXT("scrack"),TEXT("sburst"),TEXT("sdoor"),TEXT("sheal")};
                SoundStage.Cue(sounds[s],e.who==Seat?.81f:.29f);
                if(e.who==Seat)CombatRumble(.67f,.17f);
            }
            Band(foot,.35f+.6f*draw,s,FRotator::ZeroRotator,1.8f*close);
            if(s!=3&&t<.62f)Ray(tip,target,s,draw*1.55f);
            switch(s){
                case 0:
                    for(int j=0;j<9;j++){
                        const FVector dir=radial(j*2.4f);
                        const float z=FMath::SmoothStep(j*.021f,.38f+j*.021f,t);
                        Put("FXGlacier",foot+dir*(.42+impact*.9)+up*(impact*.54),
                            FRotator(13+impact*45,j*137,0),FVector(.48,.43,(1.35+.52*FMath::Sin(float(j)))*z)*close);
                    }
                    Orb(target,.84f*envelope,0,glare*.51f);break;
                case 1:
                    for(int j=0;j<8;j++){
                        const FVector pos=foot+radial(j*PI/4+t*4)*(.59-impact*.37);
                        Put("FXTorch",pos,FRotator(0,j*45,0),FVector(.78,.78,(1.+2.4*impact))*envelope);
                    }
                    Orb(target,(.45f+impact)*envelope,1,glare);
                    Band(foot,.44f+impact*1.63f,5,FRotator::ZeroRotator,close*2);break;
                case 2:
                    for(int j=0;j<5;j++){
                        FVector prev=foot+radial(j*2*PI/5)*1.13;
                        for(int n=1;n<=7;n++){
                            const float f=n*draw/7;
                            const FVector next=foot+radial(j*2*PI/5+f*3.9f)*(1.1-.92*f)+up*(f*2.46);
                            const FVector axis=next-prev;
                            if(axis.SizeSquared()>.0001)Put("FXVine",prev,FRotationMatrix::MakeFromZ(axis).Rotator(),FVector(.32*close,.32*close,axis.Size()*.61));
                            prev=next;
                        }
                        Put("FXFrond",prev,FRotator(47,j*63,t*260),FVector(.43f*envelope));
                    }break;
                default:{
                    const float pull=FMath::SmoothStep(.29f,.94f,t);
                    const FVector soul=FMath::Lerp(target,tip,pull)+up*(1.07*FMath::Sin(pull*PI));
                    const FRotator look=(tip-soul).Rotation();
                    Put("FXMask",soul,look,FVector(.68*envelope));
                    Put("FXOmen",soul,look,FVector(.68*envelope));
                    Orb(soul,.55f*envelope,3,glare*.73f);
                    for(int j=0;j<3;j++){
                        FVector knot=soul;
                        for(int n=1;n<10;++n){
                            const float f=n/9.f;
                            const FVector next=FMath::Lerp(soul,tip,f)+radial(t*8+j*2.1f+f*5)*(.18*f*(1-f)*4);
                            Ray(knot,next,3,1.25f*close);knot=next;
                        }
                    }break;
                }
            }
            if(t<.49f)continue;
        }
        const bool struck=e.type==Night::Execute;
        const float u=struck?(t-.49f)/.51f:t;
        const bool counter=e.type==Night::Parry||e.type==Night::PerfectDodge;
        const FVector centre=counter?source:e.type==Night::BreakPoint?BossContact(e.b,e.slot):target;
        const int dye=counter?5:struck?s:6;
        if(e.type==Night::Parry)Ray(source,FMath::Lerp(source,target,FMath::Min(1.f,t*4)),5,2.8f*fade);
        Band(centre,(.19f+1.45f*u),dye,FRotator(14,0,0),1.7f*(1-u));
        const int count=Fast?16:29;
        for(int j=0;j<count;++j){
            const FVector v=radial(j*2.39996f)*(.91+.46*FMath::Sin(float(j)))+up*(.53+FMath::Cos(float(j)*.8f));
            const FVector spark=centre+v*(.12f+u*1.8f)-up*(u*u*1.18);
            const float size=(1-u)*(struck?.094f:.037f)*glare;
            Put(Gems(j%3?dye:5),spark,FRotationMatrix::MakeFromZ(v).Rotator(),FVector(size,size,size*3.16));
        }
    }
}
