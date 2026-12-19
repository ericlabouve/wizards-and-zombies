struct FFlare {Night::Event E; float StartAt,Span,Force; FVector Origin,ThornHit,Contact;};
TArray<FFlare> Flares;
FString Message;float HideAt=0;
int OldMask=0;
const char* Gems(int dye) const {
    static const char* const Names[]={"LD0","LD1","LD2","LD3","LD4","LD5","LD6","LD7"};
    return Names[dye&7];
}
void Band(FVector pos,float radius,int dye,FRotator orientation=FRotator::ZeroRotator,float thick=1){
    static const char* const Names[]={"LR0","LR1","LR2","LR3","LR4","LR5","LR6","LR7"};
    if(radius>.003)Put(Names[dye&7],pos,orientation,FVector(radius,radius,thick));
}
void Ray(FVector a,FVector b,int dye,float thickness=1){
    static const char* const Names[]={"LB0","LB1","LB2","LB3","LB4","LB5","LB6","LB7"};
    if((b-a).SizeSquared()>.00001)Put(Names[dye&7],(a+b)*.5,FRotationMatrix::MakeFromZ(b-a).Rotator(),FVector(thickness,thickness,(b-a).Size()));
}
void Path(V a,V b,int dye,float r=1,float up=.15f){
    const int n=FMath::Max(1,FMath::CeilToInt((b-a).length()));
    for(int i=0;i<n;i++)Ray(Pos(a+(b-a)*(float(i)/n),up),Pos(a+(b-a)*(float(i+1)/n),up),dye,r);
}
void Circle(V a,float r,int dye,float thickness=1){
    if(r<.04f)return;
    const int n=FMath::Clamp(int(r*6),20,72);
    for(int i=0;i<n;i++)Ray(Pos(a+Forward(360.f*i/n)*r,.13f),Pos(a+Forward(360.f*(i+1)/n)*r,.13f),dye,thickness);
}
#include "ChargeArt.inl"
using FWeave=TWeave<FExpedition>;
FWeave Weave{this};
float PlantStep=0.f;
// Keep a short, tapered trace of the wand tip. Sample in game time, so
// slower frames and paused spellbook previews cannot leave stale streaks.
struct FCrystalStroke {
    FVector P[9]{};
    float T[9]{};
    int Count=0;
    bool EyesView=false;
};
FCrystalStroke Strokes[4];
void TraceCrystal(int who){
    auto& path=Strokes[who];
    const auto& ps=G.player(who);
    const bool eye=Eyes==who;
    if(ReduceMotion||G.party[who].hp<=0||(ps.windup<=0&&ps.recovery<=0)){
        path.Count=0;
        return;
    }
    const FVector tip=WandPoint[who];
    if(path.EyesView!=eye||(path.Count&&(Time<path.T[0]||Time-path.T[0]>.09f||
        FVector::DistSquared(path.P[0],tip)>1.44)))path.Count=0;
    path.EyesView=eye;
    if(!path.Count||Time-path.T[0]>=.012f){
        path.Count=FMath::Min(path.Count+1,9);
        for(int j=path.Count-1;j>0;--j){
            path.P[j]=path.P[j-1];
            path.T[j]=path.T[j-1];
        }
        path.P[0]=tip;
        path.T[0]=Time;
    }
    if(path.Count<2)return;
    const FVector lens=Lens->GetActorLocation()*.01;
    const auto dye=SparkColour(G.party[who].type);
    const float fade=ps.recovery>0?1-FMath::SmoothStep(.42f,1.f,ps.castPhase()):1;
    for(int j=0;j<path.Count;++j){
        const FVector at=j?path.P[j]:tip;
        const FVector dir=(path.P[FMath::Min(j+1,path.Count-1)]-(j?path.P[j-1]:tip));
        const float strength=fade*FMath::Max(0.f,1-(Time-path.T[j])/.12f)*(1-float(j)/(path.Count-1));
        const FVector half=((lens-at)^dir).GetSafeNormal()*strength*(eye?.013f:.047f);
        FLinearColor edge=dye,core=FMath::Lerp(dye,FLinearColor::White,.57f);
        edge.A=0;
        core.A=strength*(ReduceFlashes?.30f:.78f);
        Plasma.Vertex(at-half,edge);
        Plasma.Vertex(at,core);
        Plasma.Vertex(at+half,edge);
        if(j)Plasma.Row(3);
    }
}
#include "DuelArt.inl"
void ResetFX(){
    QuestCard={};
    ResetHordeArt();ResetPickupArt();DuelVFX.Reset();LastWarning=CounterResultUntil=0;
    LastCastTime=-1.f;
    for(auto& movement:WizardMotion)movement={};
    for(auto& stroke:Strokes)stroke.Count=0;
    if(DivineArt.Mesh)DivineArt.Commit();
    PlantStep=0.f;Weave=FWeave{this};Flares.Reset();HideAt=0;OldMask=0;
}
void Notify(FString text){Message=text;HideAt=Time+3.2f;}
void AfterStep(){
    // A frame can receive zero, one or several canonical simulation ticks.
    // Advance only pre-existing casts, before accepting the new releases.
    const float interval=(PartyPlaying?1.f/30:1.f/60)*(G.counterActive()?Sim::CounterSpeed:1.f);
    for(auto& effect:Weave.SchoolCasts)effect.Time+=interval;
    PlantStep+=interval;
    SoundEvents();
    // Signal the leading edge of each window once, on the input clock.
    const float beat=G.untilCounterBeat(Seat);
    if(!Menu&&!Paused&&!InGamePanel&&!PartyReplay&&G.player(Seat).counterChain.left>0&&
       beat<=Sim::CounterTolerance&&beat+(PartyPlaying?1.f/30:1.f/60)>Sim::CounterTolerance){
        SoundStage.Cue(TEXT("skey"),.2f);
        CombatRumble(.14f,.045f);
    }
    if(OldMask!=G.nacre.mask){OldMask=G.nacre.mask;
        Notify(OldMask==127?TEXT("Passage open  /  Cross the southern arch"):TEXT("Pearl found  /  A memory returns"));}
    for(int i=0;i<G.eventCount;i++){
        const auto& e=G.events[i];
        if(G.adventure)TrailEvent(e);
        PickupEvent(e);
        DirectorEvent(i);
        if(RecordDuel(e))continue;
        if(e.type==Night::Learned&&SharedRun()&&e.who>=0&&e.who<2)CouchSlots[e.who]=e.slot;
        if(e.type==Night::Learned&&e.who==Seat){Slot=e.slot;Notify(UTF8_TO_TCHAR(G.spell(Slot,Seat).name));}
        if(e.type==Night::LevelUp&&e.who==Seat)Notify(FString::Printf(TEXT("Level %d    →    %d"),e.slot-1,e.slot));
        if(e.type==Night::Release||e.type==Night::SeedShot){
            if(e.type==Night::Release&&Reading()&&e.who==0&&e.slot==Spell)TrialReleased=true;
            Weave.BeginSchool(G,i);
            continue;
        }
        if(e.type==Night::SplitBeam){
            const bool boss=e.slot>=Night::MaxDead;
            FVector end=boss?BossContact(e.b,(e.slot-Night::MaxDead)%4):ContactAt(e.b);
            if(end.IsNearlyZero())end=FocusImpact(e.b,1.24f,e.who);
            const float force=ChargeForce(G.player(e.who).shotCharge);
            if(Flares.Num()<180)Flares.Add({e,Time,.29f+.13f*force,force,FVector::ZeroVector,FVector::ZeroVector,end});
            continue;
        }
        // Slot 7 also carries the bell and tide ripostes. Leave those
        // intact, as well as the burst at the end of each flying pod.
        const bool counter=e.type==Night::Beam&&e.who<0&&e.size>1.f;
        const bool pod=e.type==Night::Pulse&&e.who>=0&&e.who<G.partySize()&&e.slot==8&&G.spell(8,e.who).kind==Night::sentry;
        if(e.slot>0&&!counter&&!pod&&(e.type==Night::Beam||e.type==Night::Mark||e.type==Night::Pulse||e.type==Night::Strike))continue;
        const bool primary=e.type==Night::Beam&&e.slot==0&&e.who>=0&&e.who<G.localPlayers;
        const float force=primary?ChargeForce(G.player(e.who).shotCharge):0.f;
        // Wildthorn records a full ground-clipped lane after the aimed
        // release. Keep the initial hit as a waypoint above that lane.
        FVector thorn=FVector::ZeroVector;
        if(primary&&G.party[e.who].type==2){
            for(int j=i-1;j>=0;--j){
                const auto& before=G.events[j];
                if(before.type!=Night::Release||before.who!=e.who)continue;
                const float along=(before.b-e.a).length();
                if(before.slot==0&&along>0&&along<(e.b-e.a).length())
                    thorn=ContactAt(before.b);
                if(thorn.IsNearlyZero())thorn=FocusImpact(before.b,1.24f,e.who);
                break;
            }
        }
        if(Flares.Num()<180)Flares.Add({e,Time,e.type==Night::LevelUp?1.35f:e.type==Night::Beam?.29f+.13f*force:.57f,force,FVector::ZeroVector,thorn,
            e.type==Night::Impact?ContactAt(e.a):e.type==Night::Beam?ContactAt(e.b):FVector::ZeroVector});
    }
    RecordHordeHits();
}
// Trace the wizard's actual path over the last third of a second, including
// corners and elevation changes. Dust stays at the sampled floor, while two
// filaments stream off the heels and settle toward it. No per-mote actors.
void WizardWake(int who){
    const auto& m=WizardMotion[who];
    if(m.Air<.005f||!m.Sample||Eyes==who||Cinema()||Menu)return;
    const FVector foot=Pos(G.party[who].p);
    const double distance=FVector::DistSquared(Lens->GetActorLocation()*.01,foot);
    if(distance>900)return;
    const bool simple=Fast||distance>169||ReduceMotion;
    const int school=G.party[who].type&3;
    const float bright=m.Air*(ReduceFlashes?.46f:.85f);
    const float time=Time*(ReduceMotion?.35f:1.f);
    const float phase=time*8.7f+who*1.817f;
    const auto tint=SparkColour(school);
    const FVector up=FVector::UpVector;
    const FVector lateral=(up^m.Travel).GetSafeNormal();
    const float frac=FMath::Clamp((Time-m.Sample)/.031f,0.f,1.f);
    const int count=simple?5:10;
    FVector lane[11];
    lane[0]=foot;
    for(int j=1;j<=count;j++){
        const int k=(j-1)*(simple?2:1);
        lane[j]=FMath::Lerp(m.Wake[k+1],m.Wake[k],frac);
    }
    for(float sign:{-1.f,1.f}){
        for(int j=0;j<=count;j++){
            const float u=float(j)/count;
            const float curl=phase-6*u+sign;
            const float lift=(m.Height+.101f)*(1-u)+.083f+u*.106f*FMath::Sin(curl);
            const FVector at=lane[j]+lateral*(sign*(.155+.125*u)+.082*FMath::Cos(curl))+
                up*FMath::Max(.055f,lift)-m.Travel*(.47f*(1-u));
            const FVector width=(up+lateral*(sign*FMath::Cos(curl)))*(.092f*(1-u)*m.Air);
            FLinearColor edge=tint,heart=FMath::Lerp(tint,FLinearColor::White,.54f);
            heart.A=bright*(1-u);
            edge.A=0;
            Plasma.Vertex(at-width,edge);
            Plasma.Vertex(at,heart);
            Plasma.Vertex(at+width,edge);
            if(j)Plasma.Row(3);
        }
    }
    const int specks=simple?5:13;
    for(int j=0;j<specks;j++){
        const float life=FMath::Frac(j*.618034f+time*2.55f);
        const int at=FMath::Min(count-1,int(life*count));
        const float spin=j*2.4f+phase*.32f;
        const float size=bright*(.011f+.027f*FMath::Sin(PI*life));
        const FVector dot=FMath::Lerp(lane[at],lane[at+1],life*count-at)+
            lateral*((.19+.33*life)*FMath::Sin(spin))+up*(.058+life*(.23+.19*FMath::Cos(spin)));
        Put(Gems(j%4?school:6),dot,FRotator(0,spin*57,phase*67),FVector(size,size,size*2.1));
    }
    // Soft tinted pool and a thin footlight at takeoff and landing.
    if(!simple){
        FLinearColor rim=tint,glow=tint;
        glow.A=.32f*bright;rim.A=0;
        for(int j=0;j<=20;j++){
            const V edge=G.party[who].p+Forward(j*18)*(.68f*m.Air);
            Plasma.Vertex(foot+up*.102,glow);
            Plasma.Vertex(Pos(edge,.102f),rim);
            if(j)Plasma.Row(2);
        }
    }
}

void Magic(float dt){
    if(Menu&&!Reading())return;
    const float t=Time;
    const FRotator spin(0,t*64,0);
    PickupFixtures();
    if(G.map==4){
    for(int i=0;i<7;i++){
        const V point=Sim::Resonators[i];
        Put("LPlate",Pos(point));
        Put("SCarve",Pos(point),FRotator(0,t*2.f,0));
        bool live=(i==0||(G.opened&(1<<(i-1))));
        if(!live)continue;
        int color=G.orrery.chart&(1<<i)?5:0;
        Circle(point,2.05f,color,.93f);
        for(int j=0;j<12;j++){
            auto f=Forward(j*30);
            Ray(Pos(point+f*1.57f,.12),Pos(point+f*1.91f,.12),color,j%3==0?1.36f:.7f);
        }
        if(G.orrery.flash[i]>0)Band(Pos(point,1-G.orrery.flash[i]),2*G.orrery.flash[i],6);
        if(G.nacre.trial&&!(G.nacre.mask&(1<<i))){
            auto p=Pos(Sim::Pearls[i],.71f+.08f*FMath::Sin(t*2+i));
            Put("LPearl",p);Band(p,.20f,5,FRotator(51,t*70,0),.29f);
        }
    }
    if(G.passageReady())for(int i=0;i<4;i++)Band(Pos({0,Sim::PassageZ+i*.22f},1.5),1.72f-i*.05f,i%2?5:0,FRotator(90,0,0));
    auto& ride=G.manta[Seat];
    if(G.soaring(Seat)&&ride.rings<Sim::FlightRings)for(int k=0;k<2;k++){
        auto ring=Sim::flightRing(ride,ride.left,k==1);
        Band(Pos(ring.p,8),ring.radius,k?5:0,FRotator(90,Yaw(G.party[Seat].p-ring.p),0),3);
        Band(Pos(ring.p,6),ring.radius,k?5:0);
    }
    Ocean();
    }
    PickupLoot();
    for(int i=G.localPlayers;i<G.partySize();i++)if(G.party[i].shieldTime>0&&G.party[i].shield>0){
        Band(Pos(G.party[i].p,.25f+WizardLift(i)),.73f,0);
        Band(Pos(G.party[i].p,1.06f+WizardLift(i)),1.08f,0,FRotator(78,t*76,0),.4f);
    }
    for(int i=0;i<G.partySize();i++)WizardWake(i);
    if(Eyes>=0){
        const auto& caster=G.party[Seat];
        const auto& state=G.player(Seat);
        FQuat view=FRotator(Look,Bearing,0).Quaternion();
        FVector origin=Pos(caster.p,1.67f+state.jumpHeight+WizardLift(Seat)+G.riderLift(Seat));
        if(InGallery()){
            FRotator face=FRotator(Look,Bearing,0);
            FrameVault(origin,face,92.f);
            view=face.Quaternion();
        }
        const auto beat=CastingBeat(Seat);
        if(InkVisible())PrepareInk(caster.type);
        const bool painted=InkVisible()&&HandDye.IsValid();
        const float draw=FMath::Min(beat.Gather,ChargePose(ChargeHeld(Seat)));
        const float pull=beat.Gather-draw;
        const float thrust=beat.Fire;
        const float cut=caster.type==3?.076f*pull-.087f*thrust:0.f;
        const float arc=caster.type==2?.044f*(thrust-pull):0.f;
        const float drive=caster.type==1?.055f*thrust:0.f;
        const float unfold=caster.type==0?.082f*thrust:0.f;
        const float recoil=thrust*(state.gestureSlot==0?ChargeForce(state.shotCharge):0.f);
        const float framing=Reading()?.445f:Focus?.705f:1.f;
        // Match the planted steps and cast timing without rolling the camera.
        const auto& motion=WizardMotion[Seat];
        const float ease=(1-beat.Fire)*(1-beat.Gather)*(ReduceMotion?.24f:1.f);
        const float sail=ease*motion.Air;
        const float stride=ease*CastPace[Seat]*(1-motion.Air);
        const float step=stride*FMath::Sin(CastStride[Seat]);
        const float bounce=stride*FMath::Cos(CastStride[Seat]*2);
        for(int side=0;side<2;side++){
            const float dir=side?1.f:-1.f;
            const float breath=.004f*FMath::Sin(t*1.7f)+.007f*bounce+.009f*step*dir+
                sail*(.006f*FMath::Sin(t*4+dir)-.027f);
            const int hand=caster.type*2+side;
            const FVector wrist=origin+view.RotateVector(FVector((side?.417:.424)+.032*step*dir+.026*sail+.078*thrust+drive-.036*beat.Echo-.034*pull-.049*draw+.042*recoil,
                dir*((side?.269:.242)+.033*sail-.054*pull-.073*thrust+(side?cut:unfold)+(side?.044:-.067)*draw)*framing,
                ((Reading()?-.26:-.118)-.049*(1-state.handsReady)+breath+arc+.04*beat.Echo+.062*pull+.03*thrust+(side?-.106:.046)*draw-.027*recoil)*framing));
            const FQuat turn=view*FRotator(3*step*dir-6*sail+14*pull+12*beat.Echo-24*thrust+(side?6.f:13.f)*draw-5*recoil,
                dir*(-9*thrust+5*pull+8*draw),dir*(4*step+11*sail+5*pull+.6*breath-9*draw+cut*170+unfold*108)).Quaternion();
            if(painted){
                // Let the off hand lead a guard while the wand whips forward on release.
                const float lift=state.gestureSlot==1&&!side?thrust*.11f:0.f;
                auto& pose=InkWrist[side];
                pose.Roll=dir*(.014f*step+.05f*sail-.15f*pull+.09f*draw-.19f*thrust+.08f*recoil+cut+unfold);
                pose.DX=dir*(.014f*step+.02f*sail+.052f*pull-.076f*thrust+.034f*draw);
                pose.DY=.33f*(1-state.handsReady)-2*breath+.055f*pull+.062f*draw-.045f*thrust-.024f*beat.Echo-lift;
                pose.Glow=(ReduceFlashes?.45f:1.f)*(.65f*draw+.85f*thrust+.2f*pull);
            }else for(int k=0;k<2;k++){
                char key[]="Grip00";key[4]+=(char)hand;key[5]+=(char)k;
                Put(key,wrist,turn.Rotator(),FVector(framing));
            }
            const FVector crystal=painted?InkPoint(caster.type,side,origin,view):wrist+turn.RotateVector((side?FVector(.37,-.516,.786)*.315:FVector(.175,.005,.977)*.139)*framing);
            if(side)WandPoint[Seat]=crystal;
            if(!painted&&sail>.03f&&!ReduceMotion){
                // Sparks peel off the outside of each glove, leaving the
                // reticle and the charge crystal unobstructed.
                for(int j=0;j<3;j++){
                    const float age=FMath::Frac(t*1.85f+j/3.f+.16f*side);
                    const FVector dust=wrist+view.RotateVector(
                        FVector(.095-.21*age,dir*(.038+.066*age),.04*FMath::Sin(5*age+j))*framing);
                    const float radius=.0045f*sail*framing*FMath::Sin(PI*age);
                    Put(Gems(caster.type),dust,view.Rotator(),FVector(radius*3,radius,radius));
                }
            }
            if(pull>0||thrust>0)Put(Gems(caster.type),crystal,spin,FVector((pull+thrust)*.034*framing));
        }
    }
    if(!Menu&&!Cinema())DuelArt();
    for(int i=0;i<G.localPlayers;i++){TraceCrystal(i);GatherLight(i);}
    if((!Menu||InGallery())&&!PartyActive()&&!G.descending())DrawLocalSpells();
    Warnings();
    for(int i=Flares.Num()-1;i>=0;--i){
        auto& fx=Flares[i];const auto& e=fx.E;float u=(t-fx.StartAt)/fx.Span;
        if(u>=1){Flares.RemoveAtSwap(i);continue;}
        bool actor=e.who>=0&&e.who<G.partySize();
        const int dye=actor?G.party[e.who].type:5;
        const FVector p=Pos(e.a,.2f);
        if(e.type==Night::SplitBeam){
            if(fx.Origin.IsNearlyZero())fx.Origin=WandPoint[e.who];
            const float weight=1.f/FMath::Sqrt(e.size);
            if(e.size<=5)ChargedShot(fx.Origin,fx.Contact,dye,e.who,fx.Force*weight,u);
            else{
                // Dense crowds use slim trails rather than dozens of full helices.
                const FVector tip=FMath::Lerp(fx.Origin,fx.Contact,FMath::Min(1.f,u/.48f));
                Ray(fx.Origin,tip,dye,(1.f-u)*weight*2.f);
                Orb(tip,.36f*weight*(1.f-u),dye,ReduceFlashes?.35f:.65f);
            }
            continue;
        }
        if(e.type==Night::Beam||e.type==Night::SeedShot){
            FVector a=actor&&e.type==Night::Beam?WandPoint[e.who]:Pos(e.a,1.26f);
            FVector b=fx.Contact.IsNearlyZero()?FocusImpact(e.b,1.24f,e.who):fx.Contact;
            if(actor&&e.who<G.localPlayers&&e.type==Night::Beam&&e.slot==0){
                // AfterStep runs before the current frame's armature. Latch the
                // release socket here, once both camera poses are available.
                if(fx.Origin.IsNearlyZero())fx.Origin=a;
                a=fx.Origin;
                if(!fx.ThornHit.IsNearlyZero()){
                    const float sweep=FMath::SmoothStep(.46f,.76f,u);
                    if(sweep>0.f)Ray(fx.ThornHit,FMath::Lerp(fx.ThornHit,b,sweep),dye,1.41f*(1-u));
                    b=fx.ThornHit;
                }
                ChargedShot(a,b,dye,e.who,fx.Force,u);
                continue;
            }
            Ray(a,b,dye,(1-u)*FMath::Min(4.f,e.size*1.58f));
            Put(Gems(dye),FMath::Lerp(a,b,u),spin,FVector(.17));
        }else if(e.type==Night::LevelUp){
            for(int k=0;k<24;k++){
                float r=u<.65f?.64f:.64f+(u-.65f)*3;
                FVector v=p+FRotator(0,k*15+t*260,0).Vector()*r;
                v.Z+=u*2.35+.32*FMath::Sin(t*8+k);
                Put(Gems(k%6),v,spin,FVector(.096*(1-u)));
            }
        }else if(e.type==Night::Pulse||e.type==Night::Strike||e.type==Night::SaltBreak||e.type==Night::Mark){
            Band(p,e.size*u,dye);
            for(int k=0;k<14;k++)Put(Gems(dye),p+FRotator(0,k*26+u*39,0).Vector()*e.size*u+FVector(0,0,FMath::Sin(u*PI)*.56),spin,FVector(.09,.09,.45*(1-u)));
        }else if(e.type==Night::Impact||e.type==Night::Fall){
            const FVector contact=e.type==Night::Impact?(fx.Contact.IsNearlyZero()?FocusImpact(e.a,1.2f,e.who):fx.Contact)-FVector(0,0,1):p;
            for(int k=0;k<5;k++)Put(Gems(e.type==Night::Fall?3:5),contact+FRotator(0,k*72,0).Vector()*u+FVector(0,0,1+u-u*u*2),spin,FVector(.066*(1-u)));
        }
    }
    Weave.bFirstPerson=Eyes>=0;
    if(Eyes>=0)Weave.ViewOrigin=Pos(G.party[Seat].p,1.67f+G.player(Seat).jumpHeight+WizardLift(Seat)+G.riderLift(Seat))*100;
    for(auto& effect:Weave.SchoolCasts){
        const bool channel=(effect.Hero==0&&effect.Slot==6)||(effect.Hero==1&&effect.Slot==2);
        if(!effect.bSeed&&(effect.Time<.045f||channel))effect.Hand=Weave.WandPoint(G,effect.Seat);
    }
    Weave.AdvanceSchools(G,0.f,PlantStep);
    PlantStep=0;
}
void Warnings(){
    CourtSignals();
}
