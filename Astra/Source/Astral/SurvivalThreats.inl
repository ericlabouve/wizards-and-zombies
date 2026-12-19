#include "RealmContours.inl"

struct FSBThreats {
    FMarkedArea Melee,Tree[4];
    FFireLane Lane;
    float Scald=-100;
    int Type=0;
    struct FSlashSample {
        float Born=-100;
        FVector Point[3]={FVector::ZeroVector,FVector::ZeroVector,FVector::ZeroVector};
    } Slash[12];
    int Head=0,Attack=-1;
    float AttackPhase=0;
} SBThreats;

// One soft pool and a moving line. At contact the line reaches the outer
// edge, the interior clears, and a narrow ripple dissipates. No warning
// lights on the protected side of a wall or behind a swinging branch.
void SBForecast(const FMarkedArea& mark,float phase,float after,bool threatened,bool friendly=false){
    if(after>.26f)return;
    const bool landed=after>=0;
    const float advance=FMath::Clamp(phase,0.f,1.f);
    const float edge=landed?1.f:advance;
    const float fade=(landed?1.f-SBEase(.02f,.26f,after):.64f+.36f*advance)*
        (ReduceFlashes?.56f:1.f)*(threatened?1.f:.63f);
    const FLinearColor hot=friendly?FLinearColor(.12f,.93f,.47f):FLinearColor(1,.14f,.036f);
    const FLinearColor bright=friendly?FLinearColor(.48f,1,.72f):FLinearColor(1,.66f,.19f);
    for(int i=0;i<=mark.Steps;i++){
        const V delta=mark.Outer[i]-mark.Center;
        const float a=.04f/ FMath::Max(.35f,delta.length());
        const float leading=FMath::Min(1.f-2*a,edge);
        const auto row=[&](float t,FLinearColor hue,float alpha){
            hue.A=alpha*fade;
            Plasma.Vertex(Pos(mark.Center+delta*FMath::Max(0.f,t),.072f),hue);
        };
        row(0,hot,0);
        row(leading*.61f,hot,landed?0.f:.13f);
        row(leading-a*2.6f,hot,landed?0.f:.19f);
        row(leading,bright,landed?.34f:.66f);
        row(FMath::Min(leading+a,1.f-2*a),hot,landed?0.f:.16f);
        row(1.f-2*a,hot,landed?0.f:.24f);
        row(1.f-a,hot,1.f);
        row(1,bright,.41f);
        if(i)Plasma.Row(8);
    }
}

UPointLightComponent* SBFlame=nullptr;
void UpdateBreathLight(){
    const auto& d=G.dragon;
    const float cooling=Time-SBThreats.Scald;
    const bool ashes=cooling>=0&&cooling<.8f&&SBThreats.Lane.Map==G.map;
    if(Menu||G.training||G.adventure||G.map<0||G.map>2||Fast||
       (d.state!=4&&d.state!=5&&!ashes)){
        if(SBFlame)SBFlame->SetVisibility(false);
        return;
    }
    if(!SBFlame){
        SBFlame=Component<UPointLightComponent>();
        SBFlame->SetCastShadows(false);
        SBFlame->SetAttenuationRadius(670);
    }
    SBFlame->SetVisibility(true);
    const bool green=G.map==2&&d.round<5;
    SBFlame->SetLightColor(green?FLinearColor(.23f,1,.38f):FLinearColor(1,.27f,.063f));
    V point=G.fireMouth();
    float intensity=0,lift=.73f;
    if(d.state==4){
        lift=2.36f*d.scale;
        intensity=420.f+1560.f*d.phase;
    }else if(d.state==5){
        const float nearWall=d.breathLength<d.range-.25f?.87f:.24f+.32f*d.phase;
        point=point+d.aim*(d.breathLength*nearWall);
        lift=1.23f;
        intensity=3650.f+340.f*FMath::Sin(Time*15);
    }else{
        point=SBThreats.Lane.At(1,0);
        intensity=1500.f*(1-cooling/.8f);
    }
    SBFlame->SetWorldLocation(Pos(point,lift)*100);
    SBFlame->SetIntensity(intensity*(ReduceFlashes?.33f:1.f));
}

// The ash bed is remembered in world space when the dragon turns away.
// Cinders wink out first. The separate blackened islands contract afterward.
void SBScald(bool warning,bool firing){
    const auto& d=G.dragon;
    auto& lane=SBThreats.Lane;
    if(warning||firing){
        lane.Update(G);
        if(firing){SBThreats.Scald=Time;SBThreats.Type=d.round;}
    }
    const float age=firing?0:Time-SBThreats.Scald;
    if(!warning&&!firing&&(age<0||age>=2.55f||lane.Map!=G.map))return;
    const bool green=G.map==2&&(warning?d.round:SBThreats.Type)<5;
    const FLinearColor hot=green?FLinearColor(.14f,1,.37f):FLinearColor(1,.17f,.019f);
    const FLinearColor light=green?FLinearColor(.74f,1,.53f):FLinearColor(1,.67f,.16f);
    const float heat=warning?.43f+.38f*d.phase:1-SBEase(.10f,1.76f,age);
    const float alpha=heat*(ReduceFlashes?.56f:1.f);
    const int slices=Fast?8:16;
    for(int j=0;j<=lane.Steps;j++){
        const float t=float(j)/lane.Steps;
        for(int k=0;k<=slices;k++){
            const float x=k*(2.f/slices)-1.f;
            const float rib=FMath::Sin(1.512f*j+2.02f*k+1.77f*FMath::Cos(1.98f*k-.57f*j));
            const float fork=FMath::Square(FMath::Max(0.f,rib));
            const bool edge=k==0||k==slices||j==lane.Steps||j==0;
            const float flow=.5f+.5f*FMath::Cos(t*lane.Length*1.6f-FMath::Abs(x)*5-Time*2.35f);
            const float level=warning?(edge?.89f:.12f+.24f*flow*flow):edge?(firing?.61f:0.f):.077f+.53f*fork;
            auto ink=FMath::Lerp(hot,light,edge?.52f:.42f*fork);
            ink.A=alpha*level;
            Plasma.Vertex(Pos(lane.At(t,x),.059f),ink);
        }
        if(j)Plasma.Row(slices+1);
    }
    if(warning){
        const float phase=d.phase;
        for(int i=-1;i<=1;i++){
            const float back=FMath::Abs(i)*FMath::Min(.11f,.55f/lane.Length);
            for(int k=-1;k<=1;k++){
                auto ink=light;ink.A=k?0.f:alpha;
                const float t=phase-back+.13f*k/lane.Length;
                Plasma.Vertex(Pos(lane.At(t,i),.081f),ink);
            }
            if(i!=-1)Plasma.Row(3);
        }
        return;
    }
    // Two rows of fractured charcoal tongues follow the floor rather than
    // a plane through the dragon's feet. Keep triangle count constant.
    for(int k=-3;k<=3;k++){
        if(Fast&&k%2)continue;
        for(int j=0;j<=lane.Steps;j++){
            const float t=float(j)/lane.Steps;
            const float rough=FMath::Sin(j*3.63f+k*1.91f);
            const float life=1-SBEase(.47f+.36f*rough,2.05f+.46f*rough,age);
            const float mid=.232f*k+.074f*rough;
            const float width=life*(.063f+.043f*rough)*FMath::Sin(PI*t);
            for(int i=-1;i<=1;i++){
                const float c=i==0?.027f+.017f*rough:.066f;
                Irises.Vertex(Pos(lane.At(t,mid+width*i),.031f),FLinearColor(c,c*.77f,c*.65f,1));
            }
            if(j)Irises.Row(3);
        }
    }
    if(!firing&&age>.78f)return;
    for(int i=0;i<(Fast?6:15);i++){
        const float u=FMath::Frac(Time*(1.36f+.13f*(i%4))+.618f*i);
        const float side=FMath::Cos(4.2f*i)*(.31f+.62f*u);
        const auto point=lane.At(1-u*u*.21f,side);
        const float scale=.063f*FMath::Sin(PI*u)*(1-SBEase(.02f,.78f,age));
        Put(Gems(green?2:i%3?1:5),Pos(point,.14f+u*(1.23f+.26f*(i%5))),FRotator(-31,53*i,87*u),
            FVector(scale,scale,scale*2));
    }
}

void SBThroat(bool warmup,bool firing){
    const auto& d=G.dragon;
    if(!warmup&&!firing){SBScald(false,false);return;}
    auto& bite=SBThreats.Melee;
    bite.Update(G,FMarkedArea::Bite);
    const float phase=warmup?d.phase:1-d.biteTimer/Sim::BiteCadence;
    const auto hit=[&](int seat){return G.party[seat].hp>0&&G.inDragonBite(G.party[seat].p);};
    SBForecast(bite,phase,-1,hit(Seat)||(CouchView()&&hit(1-Seat)));
    if(d.breathLength>=.05f)SBScald(warmup,firing);
}

void SBKeeperStrike(int i){
    const auto& k=G.trees[i];
    const bool boss=i==3;
    const auto hunted=[&](int seat){
        return k.hostile&&(boss||seat==k.aggressor)&&G.party[seat].hp>0;
    };
    const auto hit=[&](int seat){return hunted(seat)&&G.inKeeperBlow(k,boss,G.party[seat].p);};
    const bool onCouch=CouchView();
    const bool friendly=!hunted(Seat)&&!(onCouch&&hunted(1-Seat));
    const float duration=boss?1.6f:1.12f;
    const float after=(Sim::RootContact-k.windup)*duration;
    auto& mark=SBThreats.Tree[i];
    mark.Update(G,k.rake?FMarkedArea::Rake:FMarkedArea::Bough,i);
    const float phase=(1-k.windup)/(1-Sim::RootContact);
    SBForecast(mark,phase,after,hit(Seat)||(onCouch&&hit(1-Seat)),friendly);
    if(!k.rake)return;
    // The split visibly advances from the hand toward the target before
    // the thorns break through. Keep the last instant aligned to fellBlow.
    const float travel=SBEase(.24f,.92f,phase);
    const V side{-k.dir.z,k.dir.x};
    for(int j=0;j<10;++j){
        const float u=(j+.5f)*.1f;
        const float ground=(1-SBEase(0.f,.24f,after))*SBEase(u-.15f,u,travel);
        if(ground<.01f)continue;
        const auto point=k.p+(k.aim-k.p)*u+side*(j%2?-.13f:.13f);
        Put("FXBasalt",Pos(point,.025f),FRotator(0,Yaw(k.dir),j%2?22:-22),FVector(.39,.16,.32*ground));
    }
}

void SBFallTimber(int i){
    auto& pose=SBKeeper[i];
    const auto& tree=G.trees[i];
    // The serial belongs to the simulation. A spell interrupt never creates
    // an impact, and a complete blow between render frames still registers.
    if(pose.Strikes!=tree.strikes){
        if(tree.strikes>pose.Strikes&&pose.At>=0&&Time>=pose.At&&Time-pose.At<.4f){
            pose.Landed=Time;
            pose.StrikePoint=tree.rake?tree.aim:tree.p+tree.dir*(i==3?3.5f:1.93f);
            pose.Raked=tree.rake;
        }
        pose.Strikes=tree.strikes;
    }
    SBImpact(Pos(pose.StrikePoint),Time-pose.Landed,i==3?2.12f:1.1f,i==3?4:2,true);
    const float t=Time-pose.Landed;
    if(pose.Raked&&t>=0&&t<.76f){
        const float h=1.64f*(.38f+.62f*SBEase(0,.09f,t))*(1-SBEase(.27f,.76f,t));
        for(auto key:{"SBThorns","SBThornsG"})
            Put(key,Pos(pose.StrikePoint),FRotator::ZeroRotator,FVector(1.72,1.72,h));
    }
}

// Deterministic native review poses. 155 uses real movement and collision
// instead of hand-animating the centaur or the enemies it displaces.
void SBReview(int number){
    G.opened=63;G.rebuildMap();G.spawn=600;G.pending=1;G.living=0;G.invulnerable=600;
    for(auto& enemy:G.dead)enemy={};
    auto& wizard=G.party[0];
    wizard.dir={0,-1};
    if(number>=156){
        G.placeDragon(4,1);G.dragon.hp=0;G.dragonPhase(11,2.15f);
        wizard.p={8,7};
        if(number==156)G.advanceDragon(.358f*2.15f);
        else{
            G.advanceDragon(2.15f);
            G.advanceDragon((number==157?.283f:.49f)*3.6f);
        }
        Bearing=Yaw(wizard.dir);Look=7;return;
    }
    if(number<=153){
        G.placeDragon(3,1);
        auto& d=G.dragon;
        d.p={0,-5};d.dir={0,1};
        G.startInhale();
        if(number==153)G.dragonPhase(5,1.15f);
        d.phase=number==152?.62f:.72f;d.elapsed=d.phase*d.duration;d.biteTimer=.36f;
        wizard.p={4.6f,6};wizard.dir=(d.p-wizard.p).unit();
    }else if(number==154){
        for(auto& tree:G.trees)tree={};
        G.grovePhase=Sim::Cursed;G.keeperCount=0;
        auto& k=G.trees[3];k.hp=k.maxHp=18630;k.p=Sim::RootHeart;
        k.warned=k.hostile=k.rake=true;k.dir={0,1};k.aim=k.p+V{0,6};
        wizard.p=k.aim+V{2.51f,4.59f};wizard.dir=(k.p-wizard.p).unit();
        k.windup=.38f;
    }else{
        wizard.p={0,12};G.centaur.dir=wizard.dir;
        G.mountOwner=0;G.centaur.riding=G.centaur.discovered=true;
        for(int i=0;i<8;i++){
            auto* enemy=G.addDead({(i%2?.61f:-.61f),7.5f-1.88f*i},i%3==1?2:0);
            if(!enemy)break;
            enemy->dir={0,1};enemy->hp=enemy->maxHp=100;enemy->stun=6;
        }
    }
    if(number==155)wizard.dir=Forward(-24.f);
    Bearing=Yaw(wizard.dir);Look=number==155?-23:number==154?5:-5;
}
void SBStampedeStep(){
    G.step(1.f/60,V{0,-1},G.party[0].dir,0,-1,false,false,false,true,{},false,false,false,0);
    AfterStep();
}

int KeeperAtImpact(V point)const{
    if(G.inForest())for(int i=0;i<4;i++){
        const auto& tree=G.trees[i];
        if((tree.hp>0||tree.fall>0)&&(point-tree.p).length()<.14f)return i;
    }
    return -1;
}
struct FSBStrike {
    float At=-100,Amount=0;
    int Dye=0;
    FVector Point=FVector::ZeroVector;
} SBStrike[5];

void ResetSurvivalMotion(){
    SBThreats={};SBLast=-1;SBPrev=-1;SBChestTime=-100;
    for(auto& hit:SBStrike)hit={};
    for(auto& pose:SBKeeper)pose={};
}
void SBRecordContact(const Night::Event& hit){
    const bool dragon=hit.type==Night::DragonHit;
    if(!dragon&&hit.type!=Night::Impact)return;
    const int index=dragon?4:KeeperAtImpact(hit.a);
    if(index<0||hit.size<=0)return;
    // A reflected projectile or an ordinary attack on a passing zombie
    // must not play a second contact across the keeper's breastplate.
    if(!dragon&&G.trees[index].hurt<=0)return;
    auto& mark=SBStrike[index];
    const float damage=hit.size+(Time-mark.At<.072f?mark.Amount:0.f);
    const int hue=hit.who>=0&&hit.who<G.partySize()?G.party[hit.who].type:5;
    mark={Time,damage,hue,dragon?SurvivalContact():SurvivalKeeperContact(index)};
}

void SBBurstArmor(){
    for(int i=0;i<5;i++){
        const auto& mark=SBStrike[i];
        const float elapsed=Time-mark.At;
        if(elapsed<0||elapsed>.32f)continue;
        const float t=elapsed/.32f;
        const float size=i==4?G.dragon.scale:i==3?1.75f:1.f;
        const float force=.56f+.44f*SBEase(12,240,mark.Amount);
        const auto eye=(Lens->GetActorLocation()*.01-mark.Point).GetSafeNormal();
        const auto side=(eye^FVector::UpVector).GetSafeNormal(),up=side^eye;
        const auto at=mark.Point+eye*(size*(i==4?.71f:.36f));
        const float weight=force*size*(ReduceFlashes?.66f:1.f);
        const int count=Fast?5:9;
        for(int k=0;k<count;k++){
            const float a=k*2.4f+mark.At*.3f;
            const auto dir=side*FMath::Cos(a)+up*FMath::Sin(a);
            const auto v=(dir*(.81f+.12f*(k%4))+eye*.57f)*weight;
            const auto arc=[&](float u){return at+v*u-FVector::UpVector*(.57f*u*u);};
            const float scale=.79f*weight*(1-t);
            Ray(arc(FMath::Max(0.f,t-.21f)),arc(t),k%3?mark.Dye:5,1.48f*scale);
            if(k%3==0&&scale>.03f)
                Put(i==4?"FXBasalt":"FXFrond",arc(t),FRotator(t*297,44*k,t*159),
                    FVector(.13*scale,.06*scale,.17*scale));
        }
    }
}

// Attach the bright core to the three animated talons or the segment
// coming around the hip, leaving the ground cue to describe actual reach.
void SBClawTrail(bool tail,const FSBFrame* bones,float contact){
    const auto& d=G.dragon;
    auto& trail=SBThreats;
    const float time=d.phase;
    if(time<.29f||time>.91f)return;
    if(trail.Attack!=d.state||time<trail.AttackPhase){
        trail.Attack=d.state;
        for(auto& sample:trail.Slash)sample.Born=-100;
    }
    trail.AttackPhase=time;
    auto& latest=trail.Slash[trail.Head];
    if(Time-latest.Born>=.011f){
        trail.Head=(trail.Head+1)%12;
        auto& next=trail.Slash[trail.Head];
        next.Born=Time;
        for(int j=0;j<3;j++){
            const float edge=float(j-1);
            next.Point[j]=tail?bones[6].Point(FVector(.02f+edge*.17f,.01f,.03f),d.scale):
                bones[17].Point(FVector(.91f-.057f*FMath::Abs(edge),-.043f+.094f*edge,-.919),d.scale);
        }
    }
    const float phase=SBEase(.28f,contact-.05f,time)*(1-SBEase(contact+.07f,.91f,time));
    const int count=tail?1:3;
    for(int j=0;j<count;j++){
        for(int k=0;k<12;k++){
            const auto& row=trail.Slash[(12+trail.Head-k)%12];
            const float t=(Time-row.Born)/(tail?.15f:.11f);
            if(t<0||t>=1)break;
            const float force=(1-t)*phase;
            const auto p=row.Point[tail?1:j];
            const float width=d.scale*(tail?.21f:.051f)*force;
            const auto edge=FVector::UpVector*width;
            Plasma.Vertex(p-edge,FLinearColor(1,.13f,.03f,0));
            Plasma.Vertex(p,FLinearColor(1,.71f,.29f,force*(ReduceFlashes?.39f:1.f)));
            Plasma.Vertex(p+edge,FLinearColor(1,.046f,.012f,0));
            if(k)Plasma.Row(3);
        }
    }
}
