// The simulation owns pickup masks, costs, ward decay and all timers.
// Each collectible pile remains one crystal and one orb at most, even
// when local players have different remaining subsets of the same drop.
struct FPickupMotion {
    float Chest=-100.f,Offering[2]={-100.f,-100.f};
    float Learned[4]={-100.f,-100.f,-100.f,-100.f};
    int Recipient=0;
    float Browse=0;
} PickupMotion;

void LoadPickupArt(){Bank(TEXT("pickups"));}
void ResetPickupArt(){PickupMotion={};Threshold={};ResetSurvivalMotion();}

void PickupEvent(const Night::Event& e){
    if(!Menu&&!G.training&&G.map<3)SBRecordContact(e);
    if(Menu||G.map==4||G.training||e.who<0||e.who>=G.localPlayers)return;
    if(e.type==Night::BlinkTravel)CrossThreshold(e);
    if(e.type==Night::Learned)PickupMotion.Learned[e.who]=Time;
    if(e.type==Night::Purchase||(e.type==Night::Learned&&e.slot>=7)){
        PickupMotion.Chest=Time;PickupMotion.Recipient=e.who;
        const auto toward=G.party[e.who].p-G.arena().chest;
        PickupMotion.Browse=Yaw(toward.dot(toward)>.04f?toward:G.party[e.who].dir*-1.f);
    }
    if(e.type==Night::Offering&&e.slot>=6&&e.slot<=7)
        PickupMotion.Offering[e.slot-6]=Time;
}

float PickupPlinth(V at,float radius)const{
    // Evaluate the four corners and four edge midpoints on sloped Pyre
    // ground. The recessed stone foot can sink. The hinge and lock cannot.
    if(G.map!=1)return 0;
    float top=Height(at);
    for(int j=0;j<8;j++)top=FMath::Max(top,Height(at+Forward(j*45)*radius));
    return top-Height(at);
}

void PickupChest(V at){
    const auto& motion=PickupMotion;
    const float age=Time-motion.Chest;
    const float reveal=FMath::SmoothStep(.06f,.49f,age)*(1-FMath::SmoothStep(1.41f,1.98f,age));
    const float key=FMath::SmoothStep(0.f,.18f,age)*(1-FMath::SmoothStep(1.87f,2.11f,age));
    const float lift=FMath::SmoothStep(.29f,.93f,age)*(1-FMath::SmoothStep(1.27f,1.67f,age));
    const FVector p=Pos(at,PickupPlinth(at,1.22f));
    const float yaw=at.x>0?-132.f:117.f;
    const FRotator face(0,yaw,0);
    Put("PKCoffer",p,face);
    const FVector hinge=p+face.RotateVector(FVector(-.493,0,.82));
    Put("PKLid",hinge,FRotator(73*reveal,yaw,0));
    const auto clasp=p+face.RotateVector(FVector(.56,0,.69));
    // Retract the lock before the raised lid can catch it.
    const FRotator seal(-64*key,yaw,0);
    Put("PKSeal",clasp,seal);
    Put("PKSealG",clasp,seal);
    if(reveal<.43f){
        const auto marker=p+FVector(0,0,1.66+.062*FMath::Sin(Time*2.45f));
        const float scale=1-FMath::SmoothStep(.02f,.43f,reveal);
        Put("PKCompass",marker,FRotator(0,Time*(ReduceMotion?11.f:37.f),0),FVector(.91*scale));
    }
    if(reveal<=.001f)return;
    const int hue=G.party[motion.Recipient].type;
    const FVector book=p+face.RotateVector(FVector(.21*lift,0,.84+.72*lift));
    const float bearing=motion.Browse==0.f?Yaw(G.party[motion.Recipient].p-at):motion.Browse;
    const float turn=FMath::FindDeltaAngleDegrees(yaw,bearing);
    const FRotator cover(-27*lift,yaw+turn*lift+7*FMath::Sin(age*3),3*FMath::Cos(age*5));
    const float scale=.53f+.47f*lift;
    Put("PKFolio",book,cover,FVector(scale));
    Put("PKInk",book,cover,FVector(scale));
    const float leaf=FMath::SmoothStep(.49f,1.26f,age);
    if(leaf>0&&leaf<1){
        const auto q=cover.Quaternion()*FQuat(FVector::ForwardVector,PI*leaf);
        Emit("PKLeaf",book+cover.RotateVector(FVector(0,0,.037)),q,scale);
    }
    const auto source=p+FVector::UpVector*.85;
    const float strength=ReduceFlashes?.33f:.71f;
    FLinearColor core(1,.53f,.086f,strength*reveal),edge=core;edge.A=0;
    for(int i=0;i<=32;i++){
        const float a=2*PI*i/32;
        Plasma.Vertex(source,core);
        Plasma.Vertex(source+face.RotateVector(FVector(.41*FMath::Cos(a),.81*FMath::Sin(a),.008)),edge);
        if(i)Plasma.Row(2);
    }
    if(lift>.18f){
        for(int j=0;j<(Fast?6:15);j++){
            const float u=FMath::Frac(j*.618f+age*1.41f);
            const float a=age*2.41f+j*2.4f;
            const FVector v=face.RotateVector(FVector(.36*FMath::Cos(a),.73*FMath::Sin(a),u*lift*1.28));
            Put(Gems(j%3?hue:5),source+v,FRotator(0,0,u*74),FVector(.025,.025,.09)*(lift*FMath::Sin(PI*u)));
        }
    }
}

void PickupAltar(V at,int kind){
    const bool relic=kind!=0,spent=(G.blessings&(1<<kind))!=0;
    const auto base=Pos(at,PickupPlinth(at,.93f));
    Put("PKPedestal",base,FRotator::ZeroRotator,FVector(1,1,.84));
    Put(relic?"PKFork":"PKBasin",base-FVector::UpVector*.159);
    const float age=Time-PickupMotion.Offering[kind];
    if(spent&&age>=1.32f)return;
    const float u=spent?FMath::SmoothStep(0.f,1.19f,age):0.f;
    const auto pos=base+FVector(0,0,relic?1.571:1.527+.047*FMath::Sin(Time*1.69f));
    const float speed=ReduceMotion?.26f:1.f;
    const float scale=1-FMath::SmoothStep(.08f,.78f,u);
    const auto jewel=pos+FVector::UpVector*(.52*u);
    if(scale>.01f){
        if(relic){
            Put("PKOrbit",jewel,FRotator(Time*43*speed,0,0),FVector(scale));
            Put("PKSun",jewel,FRotator(0,Time*69*speed,Time*41*speed),FVector(scale));
        }else{
            Put("PKWater",base-FVector::UpVector*.159,FRotator(0,Time*19*speed,0),FVector(scale,scale,1));
            Put("PKShield",jewel,FRotator(0,Time*49*speed,0),FVector(scale));
        }
    }
    if(!spent)return;
    // Altar heals the party. The ancient relic grants power to players.
    for(int i=0;i<(relic?G.localPlayers:G.partySize());++i){
        if(G.party[i].hp<=0)continue;
        const FVector foot=Pos(G.party[i].p,.16f+WizardLift(i));
        const auto inside=foot+FVector::UpVector*(1.92*u);
        const float fade=FMath::Sin(u*PI);
        if(Eyes!=i)Band(inside,.64f,relic?5:2,FRotator::ZeroRotator,.71f*fade);
        for(int j=0;j<(Fast?4:9);j++){
            const float a=2*PI*j/9+u*(relic?4.f:-4.f);
            const auto mark=inside+FVector(.72*FMath::Cos(a),.72*FMath::Sin(a),.19*FMath::Sin(j*3.17+u*4));
            Put(Gems(relic?5:2),mark,FRotator(7,0,0),FVector(.041,.041,.14)*fade);
        }
    }
}

void PickupEntries(){
    for(int i=0;i<G.entryCount();i++){
        if(!G.entryActive(i))continue;
        const auto site=G.entry(i);
        if(site.portal){
            if(G.map==4){
                Band(Pos(site.sill,.1f),1,3);
                Band(Pos(site.sill,.14f),.76f,0);
            }else LairThreshold(site.sill);
            continue;
        }
        const auto& ward=G.entryWards[i];
        float forming=0;
        for(int j=0;j<G.localPlayers;j++)if(G.player(j).wardTarget==i+1)
            forming=FMath::Max(forming,G.player(j).wardWork);
        if(ward.hp<=0&&forming<=0&&ward.flash<=0)continue;
        const FRotator face(0,Yaw(site.inward),0);
        const FVector sill=Pos(site.sill,1.094f)+face.RotateVector(FVector(.064,0,0));
        const float charging=ward.hp>0?ward.hp:forming;
        if(G.map==4){
            if(ward.hp>0)for(int j=0;j<9;j++)Band(Pos(site.sill,.1f+j*.27f),1.27f,0,face,2);
            continue;
        }
        // Five ribs trace the opening from the sill upward, losing whole
        // courses under attack. There is still a clear sight line through it.
        for(int j=0;j<5;j++){
            const float width=FMath::SmoothStep(0.f,.74f,charging*5-j);
            if(width<.001f)continue;
            const auto at=sill+FVector(0,0,.169*width+j*.343);
            const float flinch=ward.flash*FMath::Sin(ward.flash*PI*3);
            Put("PKLattice",at+face.RotateVector(FVector(.05*flinch,0,0)),face,FVector(1,1,width));
        }
        if(ward.hp>0){
            const auto pos=sill+face.RotateVector(FVector(.047,0,.88));
            const float scale=.74f+.26f*ward.hp+.074f*ward.flash;
            Put("PKShield",pos,face,FVector(.75*scale));
        }
        if(ward.flash>0){
            const float u=1-ward.flash;
            const auto mid=sill+FVector::UpVector*.74;
            for(int j=0;j<(Fast?4:9);j++){
                const auto at=mid+face.RotateVector(FVector(.38*u,.96*u*FMath::Cos(j*2.4f),
                    u*(1.84+FMath::Sin(j*2.4f)-2.1*u)));
                Put(Gems(0),at,FRotator(j*47,0,180*u),FVector(.052*ward.flash));
            }
        }
    }
}

void PickupFixtures(){
    if(G.training||Reading()||G.meadowActive)return;
    const auto& arena=G.arena();
    if(G.map==4){
        const FRotator face(0,-28,0);
        Put("SCoffer",Pos(arena.chest),face);
        Put("SClasp",Pos(arena.chest),face);
        for(int j=0;j<2;j++)if(!(G.blessings&(1<<j))){
            const V at=j?arena.relic:arena.altar;
            Put("LFont",Pos(at));
            Put(Gems(j?3:2),Pos(at,1.23f+.1f*FMath::Cos(Time*2)),FRotator(0,Time*64,0),FVector(.18,.18,.34));
        }
    }else{
        PickupChest(arena.chest);
        PickupAltar(arena.altar,0);
        PickupAltar(arena.relic,1);
        for(int j=0;j<G.localPlayers;j++){
            const float age=Time-PickupMotion.Learned[j];
            if(age<0||age>=1.34f||G.party[j].hp<=0)continue;
            const float u=age/1.34f,amount=FMath::Sin(PI*u);
            const auto p=Pos(G.party[j].p,1.14f+WizardLift(j)+u*1.26f);
            const int hue=G.party[j].type;
            for(int k=0;k<6;k++){
                const float a=PI*k/3+u*(ReduceMotion?.37f:2.85f);
                const auto at=p+FVector(.68*FMath::Cos(a),.68*FMath::Sin(a),.11*FMath::Sin(a*2));
                Put(Gems(k%2?hue:5),at,FRotator(0,0,u*57),FVector(.056,.056,.13)*amount);
            }
        }
    }
    PickupEntries();
}

void PickupLoot(){
    if(G.training||Reading())return;
    const bool both=SharedRun()&&G.localPlayers==2;
    for(int i=0;i<G.shardPileCount;i++){
        auto& pile=G.shardPiles[i];
        const V p=pile.p;
        const float phase=p.x*1.7f+p.z*2.3f;
        const float bob=FMath::Cos(phase+Time*3.f);
        const unsigned shards=pile.shards(Seat)|(both?(pile.mask|pile.secondMask):0);
        const unsigned mana=pile.orbs(Seat)|(both?(pile.orbMask|pile.secondOrbMask):0);
        if(G.map==4){
            if(shards)Put("LShard",Pos(p,.31f+.065f*bob),FRotator(0,Time*64+phase*57.f,0));
            if(mana)Put("LMana",Pos(p+V{.18,.18},.25f-.055f*bob),FRotator(12,-Time*48+phase*57.f,18));
            continue;
        }
        const float fade=FMath::SmoothStep(0.f,2.5f,pile.expires-G.age);
        if(fade<.001f)continue;
        // Lay out only the centroid of the remaining bits. This keeps a
        // single late pickup directly over its actual collectible location.
        auto draw=[&](unsigned mask,bool orb){
            if(!mask)return;
            V offset{};
            int count=0;
            for(int bit=0;bit<12;bit++)if(mask&(1u<<bit)){
                offset=offset+(orb?Sim::OrbOffsets[bit]:Sim::ShardOffsets[bit]);
                ++count;
            }
            if(!count)return;
            V center=p+offset*(1.f/count);
            if(count>1&&shards&&mana)center=center+(orb?V{.103f,.091f}:V{-.103f,-.091f});
            const float scale=(1+.071f*FMath::Min(count-1,5))*fade;
            const float spin=phase*57+Time*(ReduceMotion?13.f:orb?-44.f:78.f);
            const float sway=ReduceMotion?0.f:bob*.054f;
            const FVector at=Pos(center,orb?.22f-sway:.35f+sway);
            Put(orb?"PKMana":"PKShard",at,FRotator(orb?12:0,spin,orb?18:7),FVector(scale));
        };
        draw(shards,false);
        draw(mana,true);
    }
}
