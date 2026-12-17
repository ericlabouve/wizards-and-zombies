// Exercise the same queue, tick and POV snapshots exported to the browser.
// clang++ -std=c++17 -O2 Tools/verify-online.cpp -o /tmp/verify-online
#include "../Web/bridge.cpp"
#include <cassert>
#include <cstdio>

static constexpr float dt=1.f/30;
static constexpr int order[]={3,1,0,2};
static float* prepare(int count=4,int view=3,int map=0){
    beginRun(order[0],map,731);
    return onlineParty(count,order[0],order[1],order[2],order[3],view);
}
static void quiet(){
    for(auto& e:game.dead)e={};
    game.living=0;game.pending=1;game.spawn=999;
}
static int owner(int type){
    for(int i=0;i<output[12];i++)if(output[800+8*i]==type)return int(output[801+8*i]);
    return -9;
}
static void rosters(){
    for(int map=0;map<4;map++)for(int n=1;n<=4;n++)for(int seat=0;seat<n;seat++){
        auto d=prepare(n,seat,map);
        assert(game.online&&!game.fillParty&&game.localPlayers==n&&d[2438]==n&&d[2439]==n);
        for(int i=0;i<4;i++){
            const auto& a=game.party[i];
            const int shown=i==seat?0:i==0?seat:i;
            if(i>=n){assert(!a.hp&&!a.maxHp);continue;}
            assert(a.type==order[i]&&a.hp==100&&d[38+shown*16]==a.type);
            assert(game.accessible(a.p)&&game.clear(a.p,a.p,.4f));
            if(map==3)assert(game.inMeadowCamp(a.p));
            for(int j=0;j<i;j++)assert((a.p-game.party[j].p).length()>1);
            const auto& state=game.player(i);
            assert(!state.xp&&state.learned==7&&state.characterLevel==1&&state.castMana==100);
        }
        assert(d[38]==order[seat]&&d[32]==game.party[seat].p.x);
    }
    prepare();
    onlineParty(6,2,2,-1,6,5);
    int used=0;
    for(auto& a:game.party)used|=1<<a.type;
    assert(used==15&&viewSeat==0);
    onlineInput(-1,1,0,0,-1,0,0,0,0);
    onlineInput(4,1,0,0,-1,0,0,0,0);
    beginRun(1,0,8);configureParty(2,true,0,true);
    assert(!game.online&&output[38]==1&&output[54]==0&&output[2439]==4);
}
static void chapterProfiles(){
    for(int chapter=1;chapter<=4;chapter++)for(int view=0;view<4;view++){
        beginRun(order[0],3,17);
        auto d=onlineParty(4,order[0],order[1],order[2],order[3],view,chapter);
        for(int i=0;i<4;i++){
            const int base=2540+4*i;
            assert(game.player(i).xp==startingXP(chapter));
            assert(d[base]==chapter&&d[base+1]==(1<<(3+chapter/2))-1);
            assert(d[base+2]==startingCapacity(chapter)&&d[base+3]==startingCapacity(chapter));
            game.restoreProgress(startingXP(i+1),i?1<<(6+i):0,i);
        }
        snapshot();
        assert(d[1960]==view+1);
        for(int i=0;i<4;i++){
            const int base=2540+4*i;
            assert(d[base]==i+1&&d[base+1]==game.player(i).learned);
            assert(d[base+2]==startingCapacity(i+1)&&d[base+3]==startingCapacity(i+1));
        }
    }
    auto d=prepare(1,0,3);
    for(int i=2544;i<2556;i++)assert(!d[i]);
    // A stale Adventure chapter must never grant XP on an Endless start.
    beginRun(3,0,321);onlineParty(4,3,1,0,2,2,4);
    for(int i=0;i<4;i++)assert(playerXP(i)==0&&d[2540+i*4]==1);
}
static void movementAndCombat(){
    auto d=prepare();
    quiet();
    auto& enemy=*game.addDead({0,6},0);
    enemy.hp=enemy.maxHp=1000;enemy.stun=15;
    for(int i=0;i<4;i++){
        game.party[i].p={0,9};
        onlineInput(i,i==2?-1:i==3?1:0,0,1,0,0,i==2?1:-1,4|(i==3?1:0)|(i>=2?256:0),i!=0);
    }
    onlineTick(dt);
    assert(!game.autoLocked&&!game.second.autoLocked);
    assert(game.player(2).autoLocked&&game.player(3).autoLocked);
    assert(game.party[0].p.x==0&&game.party[1].p.x==0&&game.party[2].p.x<0&&game.party[3].p.x>0);
    assert(d[7]>0&&d[7]==d[2500]&&d[2452]&&d[2440]&&!d[2516]);
    assert(owner(JumpTakeoff)==0&&owner(Gather)==2&&d[2518]==1&&d[2519]==1);
    for(int i=0;i<16;i++)onlineTick(dt);
    assert(game.party[2].shield==65&&game.party[3].shield==0);
    game.player(3).powerScale=2;
    game.damage(enemy,100,true,3);
    snapshot();
    assert(enemy.hp==800&&enemy.mind.victim==3&&owner(Impact)==0&&d[11]==2);
    game.restoreProgress(220,256,3);
    game.player(3).castMana=80;
    game.player(3).mana=149;
    game.player(3).wardWork=.75f;
    game.switchRide(3);
    game.player(3).gestureSlot=8;
    game.releaseCast(0,3);
    snapshot();
    assert(d[1960]==2&&d[1963]==80&&d[2]==149&&d[2050]==.75f&&playerXP(0)==220);
    assert(d[2451]==0&&d[1971]&&owner(CentaurRide)==0&&owner(Mark)==0);
    assert(d[8180]==100&&d[2505]==100&&d[8181]==d[2506]&&d[8182]==d[2507]);
    game.emit(Fall,3,{},{});
    snapshot();assert(owner(Fall)==3); // Enemy kind, independent of POV.
}
static void lootAndRescue(){
    auto d=prepare();
    quiet();
    const V drop={0,6};
    game.dropShards(drop,4);
    for(int i=0;i<4;i++)game.player(i).castMana-=4;
    snapshot();assert(d[4096]==1&&d[4100]==15*4097);
    for(int i=3;i>=0;i--){
        game.party[i].p=drop;game.collectShards();snapshot();
        assert(game.player(i).mana==4&&game.player(i).castMana==100);
        assert(d[4096]==(i>0));
        if(i>0)assert(!d[4100]&&game.shardPiles[0].shards(0)==15);
    }
    game.dropShards(drop,12);game.age+=game.ShardLifetime;game.collectShards();
    assert(game.shardPileCount==0);
    game.party[0].p={-2,6};game.party[2].p={0,7};
    for(int i=0;i<3;i++)game.wound(i,{},500);
    assert(!game.over&&game.closestHuman(game.party[0].p)==3&&game.reviveTarget(3)==1);
    onlineInput(3,0,0,0,-1,0,-1,2,0);
    onlineTick(dt);
    assert(game.party[1].hp==65&&!game.party[0].hp&&!game.party[2].hp&&owner(Rescue)==1);
    game.pending=0;onlineTick(dt);
    for(int i=0;i<4;i++){
        assert(game.party[i].hp==100&&game.player(i).xp==0&&game.player(i).mana==4);
        game.player(i).invulnerable=0;game.wound(i,{},500);
        assert(game.over==(i==3));
    }
    prepare(2,1);quiet();game.dropShards(drop,2);game.party[1].p=drop;
    game.collectShards();snapshot();
    assert(d[4100]==(3<<12)&&d[6800]==d[4100]);
}
static void contestedUse(){
    for(int n=3;n<=4;n++)for(int down=0;down<n;down++){
        auto d=prepare(n,down);
        quiet();
        for(int i=0;i<n;i++){
            game.party[i].p=game.arena().chest;
            game.player(i).mana=400;
            onlineInput(i,0,0,0,-1,0,i==down?0:-1,2,0);
        }
        game.wound(down,{},500);
        onlineTick(dt);
        assert(d[36]==65&&owner(Rescue)==0&&owner(Learned)==-9);
        for(int i=0;i<n;i++)assert(game.player(i).mana==400&&game.player(i).castMana==100);
        // The following tick is a new press at the chest.
        onlineInput(down,0,0,0,-1,0,-1,2,0);onlineTick(dt);
        assert(d[2]==0&&owner(Learned)==0&&(int(d[5])&896));
    }
    auto d=prepare();
    quiet();
    for(auto& a:game.party)a.p={0,7};
    game.wound(0,{},500);game.wound(1,{},500);
    for(int i=2;i<4;i++)onlineInput(i,0,0,0,-1,0,-1,2,0);
    onlineTick(dt);
    assert(game.party[0].hp==65&&game.party[1].hp==65&&d[12]==2);
}
static void delayedUse(){
    auto press=[](int id){return 2|((id<0?15:id+1)<<10);};
    const int delays[]={1,3,12,90};
    for(int n=3;n<=4;n++)for(int late=0;late<n;late++)for(int delay:delays){
        const int down=(late+1)%n,first=(late+2)%n;
        auto d=prepare(n,late);quiet();
        for(int i=0;i<n;i++)game.party[i].p=game.arena().chest;
        game.player(late).mana=400;game.wound(down,{},500);
        snapshot();assert(d[25]==12);
        const int rescue=press(int(d[25]));
        onlineInput(first,0,0,0,-1,0,-1,rescue,0);onlineTick(dt);
        assert(d[25]==0&&game.party[down].hp>0);
        for(int i=1;i<delay;i++)onlineTick(dt);
        // Only Use is stale. Jump, cast and camera preference still apply.
        onlineInput(late,0,0,0,-1,0,0,rescue|1,1);onlineTick(dt);
        assert(d[2]==400&&d[5]==7&&d[7]>0&&d[28]==1&&d[2440]);
        onlineInput(late,0,0,0,-1,0,-1,press(-1),0);onlineTick(dt);
        assert(d[2]==400&&d[5]==7);
        onlineInput(late,0,0,0,-1,0,-1,press(0),0);onlineTick(dt);
        assert(!d[2]&&(int(d[5])&896)&&owner(Learned)==0);
    }
    // All other prompt IDs, including the sixth seal, must not buy a chest.
    prepare(4,3);quiet();
    game.party[3].p=game.arena().chest;game.player(3).mana=400;
    for(int id=1;id<=13;id++){
        onlineInput(3,0,0,0,-1,0,-1,press(id),0);onlineTick(dt);
        assert(game.player(3).mana==400);
    }
    onlineInput(3,0,0,0,-1,0,-1,2,0);onlineTick(dt);
    assert(!game.player(3).mana); // Legacy Use remains supported.
}
static void rescueAtWard(){
    auto d=prepare();
    quiet();
    const auto entry=game.entry(0);
    const auto stand=game.entryPoint(entry,1.5f,0),face=entry.inward*-1;
    game.party[0].p=game.party[3].p=stand;
    game.party[3].dir=face;
    for(int i=0;i<70;i++){
        onlineInput(0,0,0,face.x,face.z,0,-1,128,1);onlineTick(dt);
    }
    assert(game.wardWork>.5f);
    game.wound(0,{},500);
    assert(!game.wardWork&&!game.wardTarget);
    game.entryWards[0].flash=1;
    onlineTick(dt);
    assert(d[25]==12&&d[2049]==-1&&d[2051]==-1&&game.entryWards[0].flash<1);
    onlineInput(3,0,0,face.x,face.z,0,-1,2|128,1);
    onlineTick(dt);
    assert(game.party[0].hp==65&&owner(Rescue)==3&&!game.player(3).wardWork);
}
static void adventureRaces(){
    // Seat zero finishes the encounter while seat two opens the seal.
    auto d=prepare(4,3,3);
    game.meadowStarted=true;game.pending=0;
    game.party[0].p={-13,9};game.party[2].p={-11,1.5f};game.party[3].p={-9,8};
    game.wound(3,{},500);
    auto& enemy=*game.addDead({-13,7},0);enemy.hp=1;
    game.cast(0,0,0);game.windup=.001f;
    onlineInput(2,0,0,0,-1,0,-1,2,0);onlineTick(dt);
    assert(game.meadowStage==1&&d[36]==100&&owner(Rescue)==0&&owner(MeadowOpened)==2);
    assert(game.player(2).mana==0&&d[2]==70&&owner(MeadowCleared)==0);
    onlineTick(dt);assert(d[2]==70&&owner(MeadowCleared)==-9);
    for(int opener=0;opener<4;opener++){
        prepare(4,3,3);
        game.meadowStage=3;game.meadowStarted=game.clueGiven=true;game.pending=0;
        game.party[opener].p=meadowEntrance;
        for(int i=0;i<4;i++)onlineInput(i,1,0,1,0,0,2,i==opener?2:1,1);
        onlineTick(dt);
        assert(!game.meadowActive&&owner(DungeonEntered)==0);
        for(int i=0;i<4;i++){
            const auto& ps=game.player(i);
            assert(ps.castMana==100&&!ps.castStage()&&!ps.jumpHeight);
            assert(!game.party[i].moving&&game.party[i].dir.z==-1);
        }
        game.opened=31;game.rebuildMap();game.chapter=5;game.pending=game.living=0;
        game.dragon.state=1;game.party[opener].p=adventureBoss+V{0,-4};game.player(opener).buyDelay=0;
        for(int i=0;i<4;i++){
            game.cast(0,0,i);
            game.player(i).autoLocked=true;
            game.player(i).target=MaxDead;
            onlineInput(i,0,0,0,-1,0,-1,i==opener?2:0,1);
        }
        onlineTick(dt);assert(game.dialogue==1);
        for(int i=0;i<4;i++){
            const auto& ps=game.player(i);
            assert(!ps.castStage()&&ps.target==-1&&!ps.autoLocked);
        }
        onlineInput(2,0,0,0,-1,0,-1,32,1);onlineTick(dt);
        for(int i=0;i<8;i++){onlineTick(dt);assert(owner(Release)==-9);}
    }
}
static void privateLoot(){
    auto d=prepare();
    quiet();
    const V drop={0,5};
    game.dropShards(drop,12);snapshot();
    const auto start=d[4097];
    assert(d[4100]==0xffffff);
    for(int i=0;i<4;i++){
        game.player(i).castMana-=12;
        game.party[i].p=drop;
        game.collectShards();snapshot();
        assert(game.player(i).mana==12&&game.player(i).castMana==100);
        if(i<3)assert(d[4097]==start&&d[4100]==0xffffff);
    }
    assert(!d[4096]&&d[4097]!=start);
    // One player's pickups must repack the correct POV mask when the last
    // pile is swapped into an expired row.
    game.dropShards(drop,4);game.age+=20;game.dropShards({0,9},5);
    game.party[3].p={0,9};game.player(3).castMana-=5;
    game.collectShards();snapshot();
    assert(d[4096]==2&&d[4100]&&!d[4103]);
    game.age+=game.ShardLifetime-20;game.collectShards();snapshot();
    assert(d[4096]==1&&!d[4100]&&d[4099]==9);
}
static void setupMirror(){
    prepare(4,3,3);
    game.enterDungeon();game.opened=31;game.rebuildMap();
    game.chapter=5;game.dragonPhase(3,10);game.pending=game.living=0;
    game.clueGiven=true;game.mirrorActive=2.1f;game.duelPhase=2;
    for(int i=0;i<4;i++){
        game.party[i].p=adventureBoss+V{0,-4};
        game.player(i).invulnerable=50;
    }
}
static void mirrorPressure(){
    for(int haste=0;haste<2;haste++){
        setupMirror();
        if(haste)for(auto& a:game.party){a.boostTime=10;a.boost=1.8f;}
        int peak=0,casts=0,returns=0;
        for(int frame=0;frame<62;frame++){
            for(int i=0;i<4;i++)onlineInput(i,0,0,0,1,-.07f,0,4,1);
            const auto d=onlineTick(dt);
            if(d[1879]>peak)peak=int(d[1879]);
            for(int i=0;i<game.eventCount;i++){
                casts+=game.events[i].type==Release;
                returns+=game.events[i].type==MirrorReturn;
            }
        }
        assert(peak>8&&casts==returns);
        std::printf("Four-player mirror%s returned %d/%d spells, peak %d simultaneous.\n",haste?" with haste":"",returns,casts,peak);
    }
    // Fill all offensive fields and both delayed meteors. At a clear
    // long-range angle the bolts stay in flight for the full 1.6 seconds.
    setupMirror();
    game.dragonPhase(4,10);
    const V position={21.5f,-19.5f},dir=(adventureBoss-position).unit();
    assert(game.clear(position,adventureBoss,.42f));
    int fields=0;
    for(int i=0;i<4;i++){
        auto& a=game.party[i];a.p=position;a.boostTime=10;a.boost=1.8f;
        for(int j=1;j<10;j++){
            const auto& spell=game.spell(j,i);
            if(spell.kind==storm||spell.kind==vortex||spell.kind==meteor||spell.kind==sentry){
                assert(fields<12);
                const bool planted=spell.kind==sentry;
                game.zones[fields++]={adventureBoss,planted?1:spell.duration,0,j,i,{},0,planted?100:0};
            }
        }
    }
    int peak=0,hits=0,returns=0;
    for(int frame=0;frame<62;frame++){
        for(int i=0;i<4;i++)onlineInput(i,0,0,dir.x,dir.z,0,0,4,1);
        auto d=onlineTick(dt);
        if(d[1879]>peak)peak=int(d[1879]);
        for(int i=0;i<game.eventCount;i++){
            const auto& e=game.events[i];
            hits+=e.type==Release||e.type==Strike||(e.type==Pulse&&e.slot>0);
            returns+=e.type==MirrorReturn;
        }
    }
    std::printf("Long-range mirror with %d fields returned %d/%d spells, peak %d simultaneous.\n",fields,returns,hits,peak);
    assert(hits==returns&&peak>40);
    setupMirror();
    output[2559]=17;
    for(int i=0;i<Simulation::MaxReflections;i++){
        const int who=i%4;
        game.party[who].p=adventureBoss+V{.125f*i,-4};
        if(i==8)game.advanceMirror(.1f);
        assert(game.reflectSpell(who,i%10,15));
    }
    auto d=snapshot();
    assert(d[1879]==Simulation::MaxReflections&&d[1885]==adventureBoss.x);
    bool found[Simulation::MaxReflections]={};
    for(int i=0;i<int(d[1879]);i++){
        const int at=i<8?1880+i*9:2560+(i-8)*9;
        const int index=int((d[at+3]-adventureBoss.x)*8);
        assert(index>=0&&index<Simulation::MaxReflections&&!found[index]);
        assert(d[at]&&d[at+7]==swapSeat(index%4)&&d[at+8]==index%10);
        found[index]=true;
    }
    assert(d[2559]==17&&d[1952]==game.escapeGate.x&&d[3100]==0&&d[2555]==100);
    game.advanceMirror(2);snapshot();assert(!d[1879]&&!d[1880]);
    game.mirrorActive=1;assert(game.reflectSpell(3,0,20));snapshot();assert(d[1879]==1&&d[1880]&&!d[1887]);
}
static void story(){
    auto d=prepare(4,2,3);
    setSharedCamera(1);
    assert(!game.sharedCamera&&!game.adventureTether());
    game.party[3].p={meadowStart.x,meadowSafeLine-1};
    onlineTick(dt);assert(game.meadowStarted);
    game.meadowStage=3;game.pending=game.living=0;game.party[3].p=meadowEntrance;
    onlineInput(3,0,0,0,-1,0,-1,2,1);onlineTick(dt);
    assert(!game.meadowActive&&owner(DungeonEntered)==0);
    for(auto& a:game.party)assert((a.p-V{0,9}).length()<2&&game.accessible(a.p));
    game.opened=31;game.rebuildMap();game.chapter=5;game.pending=game.living=0;
    game.dragon.state=1;game.party[2].p=adventureBoss+V{0,-4};game.player(2).buyDelay=0;
    onlineInput(2,0,0,0,1,0,-1,2,1);onlineTick(dt);
    assert(game.dialogue==1);
    for(int i=0;i<4;i++)onlineInput(i,1,0,0,-1,0,0,16,1);
    onlineTick(dt);assert(game.dialogue==2);
    onlineInput(3,0,0,0,-1,0,-1,32,1);onlineTick(dt);
    assert(!game.dialogue&&game.dragon.state==2);
    game.dragonPhase(3,10);game.mirrorActive=2;
    game.player(2).target=MaxDead;game.releaseCast(0,2);snapshot();
    assert(d[1879]==1&&d[1887]==0&&owner(MirrorReturn)==0);
    game.mirrorActive=0;game.damageDragon(1e5,true,2);assert(game.duelPhase==1);
    onlineInput(1,0,0,0,-1,0,-1,32,0);onlineTick(dt);
    assert(game.duelPhase==2);
    game.dragonPhase(3,10);game.damageDragon(1e5,true,3);
    onlineInput(2,0,0,0,-1,0,-1,32,0);onlineTick(dt);
    assert(game.won&&d[1871]);
}
// Replaying the same ordered frames must yield the same world even when
// packets arrive in different orders and a different client is the viewer.
static void replay(){
    struct Frame {
        float actors[768],profiles[16],hud[4][9];
        unsigned aiSeed,lootSeed;
        int wave,kills,eventCount;
    };
    static Frame frames[900];
    for(int count=3;count<=4;count++)for(int seat=0;seat<count;seat++){
        auto d=prepare(count,seat,count==4?2:0);
        for(int tick=0;tick<900;tick++){
            if(seat==count-1&&tick==180){
                // The renderer may read the last frame while disconnected.
                // Replaying the backlog must then match continuously live peers.
                for(int i=0;i<30;i++){setSharedCamera(i&1);snapshot();}
            }
            for(int k=0;k<count;k++){
                const int who=(seat+k)%count;
                if(who==count-1&&tick>=180&&tick<480){
                    onlineInput(who,0,0,0,-1,0,-1,0,0); // neutral controls during reconnect
                    continue;
                }
                const float mx=(tick/30+who)%2?.2f:-.2f;
                onlineInput(who,mx,0,0,-1,-.1f,0,4|((tick+who)%33==0?1:0),who%2);
            }
            onlineTick(dt);
            auto& expected=frames[tick];
            if(!seat){
                expected.aiSeed=game.seed;expected.lootSeed=game.lootSeed;
                expected.wave=game.wave;expected.kills=game.kills;expected.eventCount=game.eventCount;
            }
            assert(expected.aiSeed==game.seed&&expected.lootSeed==game.lootSeed);
            assert(expected.wave==d[0]&&expected.kills==d[4]&&expected.eventCount==d[12]);
            for(int i=0;i<768;i++){
                int actor=i/16;
                int index=i;
                if(actor==0)index+=16*seat;
                else if(actor==seat)index-=16*seat;
                if(!seat)expected.actors[i]=d[32+index];
                else assert(expected.actors[i]==d[32+index]);
            }
            for(int i=0;i<16;i++){
                if(!seat)expected.profiles[i]=d[2540+i];
                else assert(expected.profiles[i]==d[2540+i]);
            }
            if(!seat)for(int i=0;i<count;i++){
                auto& ps=game.player(i);
                auto* hud=expected.hud[i];
                hud[0]=ps.mana;hud[1]=ps.xp;hud[2]=ps.learned;
                hud[3]=ps.target;hud[4]=ps.castMana;hud[5]=ps.jumpHeight;
                hud[6]=ps.cooldown[0];hud[7]=ps.castStage();hud[8]=ps.castPhase();
            }
            const auto& hud=expected.hud[seat];
            assert(hud[0]==d[2]&&hud[1]==playerXP(0)&&hud[2]==d[5]&&hud[3]==d[8]&&hud[4]==d[1963]);
            assert(hud[5]==d[7]&&hud[6]==d[14]&&hud[7]==d[28]&&hud[8]==d[29]);
        }
        assert(game.kills>0);
    }
}
int main(){
    rosters();chapterProfiles();movementAndCombat();lootAndRescue();
    contestedUse();delayedUse();rescueAtWard();privateLoot();adventureRaces();mirrorPressure();story();replay();
    std::puts("Online party passed for 1–4 humans, independent views, casting, loot, rescue, Adventure and deterministic replay.");
}
