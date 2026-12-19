struct FFlare {Night::Event E; float StartAt,Span,Force;};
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
void ResetFX(){PlantStep=0.f;Weave=FWeave{this};Flares.Reset();HideAt=0;OldMask=0;}
void Notify(FString text){Message=text;HideAt=Time+3.2f;}
void AfterStep(){
    // A frame can receive zero, one or several canonical simulation ticks.
    // Advance only pre-existing casts, before accepting the new releases.
    const float interval=PartyPlaying?1.f/30:1.f/60;
    for(auto& effect:Weave.SchoolCasts)effect.Time+=interval;
    PlantStep+=interval;
    SoundEvents();
    if(OldMask!=G.nacre.mask){OldMask=G.nacre.mask;
        Notify(OldMask==127?TEXT("Passage open  /  Cross the southern arch"):TEXT("Pearl found  /  A memory returns"));}
    for(int i=0;i<G.eventCount;i++){
        const auto& e=G.events[i];
        if(e.type==Night::Learned&&e.who==Seat){Slot=e.slot;Notify(UTF8_TO_TCHAR(G.spell(Slot,Seat).name));}
        if(e.type==Night::LevelUp&&e.who==Seat)Notify(FString::Printf(TEXT("Level %d    →    %d"),e.slot-1,e.slot));
        if(e.type==Night::Release||e.type==Night::SeedShot){
            if(e.type==Night::Release&&Reading()&&e.who==0&&e.slot==Spell)TrialReleased=true;
            Weave.BeginSchool(G,i);
            continue;
        }
        // Slot 7 also carries the bell and tide ripostes. Leave those
        // intact, as well as the burst at the end of each flying pod.
        const bool counter=e.type==Night::Beam&&e.who<0&&e.size>1.f;
        const bool pod=e.type==Night::Pulse&&e.who>=0&&e.who<G.partySize()&&e.slot==8&&G.spell(8,e.who).kind==Night::sentry;
        if(e.slot>0&&!counter&&!pod&&(e.type==Night::Beam||e.type==Night::Mark||e.type==Night::Pulse||e.type==Night::Strike))continue;
        const bool primary=e.type==Night::Beam&&e.slot==0&&e.who>=0&&e.who<G.localPlayers;
        const float force=primary?ChargeForce(G.player(e.who).shotCharge):0.f;
        if(Flares.Num()<180)Flares.Add({e,Time,e.type==Night::LevelUp?1.35f:e.type==Night::Beam?.24f+.18f*force:.57f,force});
    }
}
void Magic(float dt){
    if(Menu&&!Reading())return;
    const float t=Time;
    const auto& arena=G.arena();
    const FRotator spin(0,t*64,0);
    const V center=arena.chest;
    Put("SCoffer",Pos(center),FRotator(0,-28,0));
    Put("SClasp",Pos(center),FRotator(0,-28,0));
    for(int j=0;j<2;j++)if(!(G.blessings&(1<<j))){
        V p=j?arena.relic:arena.altar;
        Put("LFont",Pos(p));Put(Gems(j?3:2),Pos(p,1.23f+.1f*FMath::Cos(t*2)),spin,FVector(.18,.18,.34));
    }
    for(int i=0;i<G.entryCount();i++){
        auto en=G.entry(i);if(!G.entryActive(i))continue;
        if(en.portal){Band(Pos(en.sill,.1),1,3);Band(Pos(en.sill,.14),.76,0);}
        if(G.entryWards[i].hp>0){
            for(int j=0;j<9;j++)Band(Pos(en.sill,.1+j*.27),1.27,0,FRotator(0,Yaw(en.inward),0),2);
        }
    }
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
    const auto& tide=G.orrery;
    if(tide.serial&&tide.time>0&&!Cinema()){
        V heading=G.tideHeading(),side={heading.z,-heading.x},origin=heading*G.tideFront();
        for(int j=-32;j<32;j++){
            V p=origin+side*float(j);
            if(FMath::Abs(p.x)>23||FMath::Abs(p.z)>23)continue;
            Ray(Pos(p,.12),Pos(p+side,.12),0,2);
            Ray(Pos(p,.37+.17*FMath::Sin(t*5+j)),Pos(p+side,.37+.17*FMath::Sin(t*5+j+1)),6,1.3f);
            Put("LD0",Pos(p,.27),spin,FVector(.16,.15,.35));
        }
    }
    for(int i=0;i<G.shardPileCount;i++){
        auto& pile=G.shardPiles[i];
        const V p=pile.p;
        // Seed phase from position so compacting the loot list cannot jerk other drops.
        const float phase=p.x*1.7f+p.z*2.3f;
        const float bob=FMath::Cos(phase+t*3.f);
        if(pile.shards(Seat))Put("LShard",Pos(p,.31f+.065f*bob),FRotator(0,t*64+phase*57.f,0));
        if(pile.orbs(Seat))Put("LMana",Pos(p+V{.18,.18},.25f-.055f*bob),FRotator(12,-t*48+phase*57.f,18));
    }
    for(int i=G.localPlayers;i<G.partySize();i++)if(G.party[i].shieldTime>0&&G.party[i].shield>0){
        Band(Pos(G.party[i].p,.25f),.73f,0);
        Band(Pos(G.party[i].p,1.06f),1.08f,0,FRotator(78,t*76,0),.4f);
    }
    if(Eyes>=0){
        const auto& caster=G.party[Seat];
        const auto& state=G.player(Seat);
        const FQuat view=FRotator(Look,Bearing,0).Quaternion();
        const FVector origin=Pos(caster.p,1.67f+state.jumpHeight+G.riderLift(Seat));
        const float draw=ChargePose(ChargeHeld(Seat));
        const float pull=state.windup>0?state.castPhase()*(1.f-draw):0.f;
        const float thrust=state.recovery>0?1-state.castPhase():0.f;
        const float recoil=thrust*(state.gestureSlot==0?ChargeForce(state.shotCharge):0.f);
        const float framing=Reading()?.445f:Focus?.705f:1.f;
        for(int side=0;side<2;side++){
            const float dir=side?1.f:-1.f;
            const float breath=.004f*FMath::Sin(t*1.7f)+.009f*caster.moving*FMath::Sin(t*10)*dir;
            const int hand=caster.type*2+side;
            const FVector wrist=origin+view.RotateVector(FVector((side?.417:.424)+.078*thrust-.034*pull-.049*draw+.042*recoil,
                dir*((side?.269:.242)-.054*pull-.073*thrust+(side?.044:-.067)*draw)*framing,
                ((Reading()?-.26:-.118)-.049*(1-state.handsReady)+breath+.062*pull+.03*thrust+(side?-.106:.046)*draw-.027*recoil)*framing));
            const FQuat turn=view*FRotator(14*pull-24*thrust+(side?6.f:13.f)*draw-5*recoil,
                dir*(-9*thrust+5*pull+8*draw),dir*(5*pull+.6*breath-9*draw)).Quaternion();
            for(int k=0;k<2;k++){
                char key[]="Grip00";key[4]+=(char)hand;key[5]+=(char)k;
                Put(key,wrist,turn.Rotator(),FVector(framing));
            }
            const FVector crystal=wrist+turn.RotateVector((side?FVector(.37,-.516,.786)*.315:FVector(.175,.005,.977)*.139)*framing);
            if(side)WandPoint[Seat]=crystal;
            if(pull>0||thrust>0)Put(Gems(caster.type),crystal,spin,FVector((pull+thrust)*.034*framing));
        }
    }
    for(int i=0;i<G.localPlayers;i++)GatherLight(i);
    Warnings();
    for(int i=Flares.Num()-1;i>=0;--i){
        const auto& fx=Flares[i];const auto& e=fx.E;float u=(t-fx.StartAt)/fx.Span;
        if(u>=1){Flares.RemoveAtSwap(i);continue;}
        bool actor=e.who>=0&&e.who<G.partySize();
        const int dye=actor?G.party[e.who].type:5;
        const FVector p=Pos(e.a,.2f);
        if(e.type==Night::Beam||e.type==Night::SeedShot){
            FVector a=actor&&e.type==Night::Beam?WandPoint[e.who]:Pos(e.a,1.26f);
            FVector b=Pos(e.b,1.24f);
            if(fx.Force>0){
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
            for(int k=0;k<5;k++)Put(Gems(e.type==Night::Fall?3:5),p+FRotator(0,k*72,0).Vector()*u+FVector(0,0,1+u-u*u*2),spin,FVector(.066*(1-u)));
        }
    }
    Weave.bFirstPerson=Eyes>=0;
    if(Eyes>=0)Weave.ViewOrigin=Pos(G.party[Seat].p,1.67f+G.player(Seat).jumpHeight+G.riderLift(Seat))*100;
    Weave.AdvanceSchools(G,0.f,PlantStep);
    PlantStep=0;
}
void Warnings(){
    const auto& c=G.court;const auto& d=G.dragon;
    auto strip=[&](V p,V f,float width,float dist,bool hit){
        V s={-f.z*width,f.x*width};
        for(int n=-1;n<2;n++){
            V start=p+s*float(n);
            Path(start,start+f*dist,n==0&&hit?6:4,hit?3.f:1.f,hit?.41f:.16f);
        }
    };
    if(d.state==4||d.state==5){
        const bool hit=d.state==5; const int color=hit?6:4;
        if(c.marks){
            for(int j=0;j<c.marks;j++){Circle(c.mark[j],c.radius,4);Band(Pos(c.mark[j],.22),c.radius*(1-d.phase),color);
                if(hit)Ray(Pos(c.mark[j]),Pos(c.mark[j],15),4,7);}
        }else if(c.move==Sim::Toll)Circle(d.p,c.reach*(hit?d.phase:1.f),color,2.32f);
        else if(c.move==Sim::Sunbreak||c.move==Sim::Moonfall){
            Circle(d.p,c.radius,4,2);
            if(c.move==Sim::Moonfall)Circle(d.p,c.reach,4);
            for(int i=0;i<32;i++)Path(d.p+Forward(i*11.25f)*(c.move==Sim::Moonfall?c.radius:0),d.p+Forward(i*11.25f)*(c.move==Sim::Moonfall?c.reach:c.radius),4,.62f);
        }else if(c.move==Sim::Shears){strip(d.p,c.blade[0],c.width,c.reach,hit);strip(c.twin,c.blade[1],c.width,c.reach,hit);}
        else for(int j=0;j<(c.move==Sim::Midnight?4:1);j++)strip(d.p,Forward(Yaw(c.hand)+j*90),c.width,c.reach,hit);
    }
    if(G.ink.slot&&(G.ink.phase==Sim::Inscribe||G.ink.phase==Sim::Sever))strip(G.ink.origin,G.ink.line,Sim::InkWidth,G.ink.length,G.ink.phase==Sim::Sever);
    if(G.belowGlass())Circle(G.newt.point,Sim::NewtRadius,G.resonatorAt(G.newt.point)>=0?2:4);
    for(auto& bell:G.divers)if(bell.slot&&bell.phase){
        Circle(bell.center,bell.phase==Sim::BellDraw?Sim::BellRadius:bell.phase==Sim::BellToll?Sim::BellRadius*bell.elapsed/Sim::BellTravel:bell.returnRadius,4);
    }
}
