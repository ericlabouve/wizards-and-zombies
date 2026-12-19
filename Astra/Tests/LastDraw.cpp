// clang++ -std=c++17 -O2 Astra/Tests/LastDraw.cpp -o .web-build/last-draw && .web-build/last-draw
#include <cassert>
#include <cmath>
#include <cstdio>
#include <vector>
#include "../../Source/Nightward/Simulation.h"
#include "../Source/Astral/LastDrawSimulation.inl"
#include "../Source/Astral/SmokeMotion.inl"
#include "../Relay/wire.inl"
using D=FLastDraw;
static void course(int fps){
    const float dt=1.f/fps;
    D d;d.start(false,0,120,120,1.5f);
    D::Command input;
    auto advance=[&](float t){for(int i=0;i<int(t*fps);i++)d.step(dt,input);};
    advance(40);assert(d.stage==D::Ready);
    input.hold=true;d.step(dt,input);assert(d.stage==D::Hold);
    input.hold=false;d.step(dt,input);assert(d.stage==D::Miss&&d.miss==1);
    advance(2);input.hold=true;advance(5);assert(d.stage==D::Miss&&d.miss==2);
    input.hold=false;advance(2);input.hold=true;
    d.step(dt,input);advance(d.delay+.08f);input.hold=false;
    d.step(dt,input);assert(d.stage==D::Reward&&d.tokens==3);
    advance(3);input.press=true;d.step(dt,input);input.press=false;advance(10.2f);
    assert(d.stage==D::Miss&&d.rivalTaps==60);
    advance(2);input.press=true;d.step(dt,input);
    for(int i=1;i<=fps*10+1;i++){input.press=(i%(fps/7)==0);d.step(dt,input);}
    assert(d.stage==D::Reward&&d.tokens==6);input.press=false;advance(3);
    input.press=true;d.step(dt,input);input.press=false;advance(19.5f);
    assert(d.stage==D::Miss&&d.miss==4);advance(2);
    input.press=true;d.step(dt,input);input.press=false;
    while(d.stage==D::Inhale)d.step(dt,input);
    while(d.stage==D::Tunnel){
        input.move.x=(d.tunnel(float(d.age)+dt)-d.player.x)/(dt*7.2f);
        d.step(dt,input);
    }
    assert(d.stage==D::Reward&&d.tokens==9);
    input={};advance(9);assert(d.stage==D::DuelReady);
    input.hold=input.press=true;d.step(dt,input);assert(d.stage==D::Duel);
    input.press=false;advance(1.95f);input.hold=false;input.infuse=true;d.step(dt,input);
    assert(d.tokens==8&&d.charge==0&&d.spell==1);
    input={};advance(100);assert(d.stage==D::Fallen&&d.tokens==9);
    input.press=true;d.step(dt,input);input.press=false;
    assert(d.stage==D::Duel&&d.health==d.maximum&&d.tokens==9);
    d.shades[0].life=0;d.step(dt,input);assert(d.stage==D::Split);
    advance(4);assert(d.stage==D::Duel&&d.shades[1].life==1435);
    advance(7);assert(d.minions[2].hp&&d.minions[3].hp);
    for(auto& e:d.shades)e.life=0;
    d.step(dt,input);assert(d.stage==D::Gloves);advance(7);
    input.left=true;d.step(dt,input);input={};advance(127);
    assert(d.stage==D::BoxingMiss&&d.theirs==300);advance(2);
    input.left=input.right=true;
    for(int i=0;i<150;i++)d.step(dt,input);
    assert(d.stage==D::Knockout&&d.punches==300);input={};advance(13);
    assert(d.stage==D::Trail);
    for(int i=0;i<3;i++)for(int j=0;j<fps*3&&!(d.mask&(1<<i));j++){
        input.move=(D::traces[i]-d.player).unit();d.step(dt,input);
    }
    assert(d.stage==D::End&&d.mask==7);
    d.start(true,42,120,120,1.5f);advance(5);assert(d.stage==D::Trail&&d.mask==0);
}
// Play both phases using only legal inputs. Repeat with varying shot drift
// to detect unwinnable changes to the enemy health, cadence and spread.
static void fullDuel(int seed){
    D d;d.start(false,seed,120,120,1.5f);
    d.banked=6;d.draw=2;d.set(D::Duel);
    for(int n=0;n<60*120&&d.stage!=D::Gloves;n++){
        D::Command input;
        const float t=n/60.f;
        input.move={std::sin(t),std::cos(t*.91f)};
        float best=100;
        for(const auto& s:d.shades)if(s.life>0){
            const auto v=s.p-d.player;
            if(v.length()<best){input.aim=v.unit();best=v.length();}
        }
        input.hold=d.charge<.94f;
        input.infuse=true;
        d.step(1.f/60,input);
        assert(d.stage!=D::Fallen);
    }
    assert(d.stage==D::Gloves&&d.phase==2);
}
// Play the complete route with the production 10-byte controls and a second
// peer draining up to 240 missed frames at a time, including both transitions.
static void partyCourse(int seats,unsigned seed,bool shared=false){
    const unsigned hz=shared?60:30;
    const unsigned rate=hz/30;
    Night::Simulation game{};
    game.online=true;game.localPlayers=seats;
    D d,replay;
    d.start(false,seed,120,120,1.5f,seats);replay=d;
    bool beyond=false,replayedBeyond=false;
    struct Packet{unsigned char data[44]{};unsigned digest=0;};
    std::vector<Packet> history;
    auto consume=[&](D& state,bool& chapter,const Packet& packet,unsigned frame){
        Night::Simulation::PlayerInput inputs[4]{};
        bool third[4]{};
        assert(FAstraWire::Decode(game,packet.data,4+10*seats,frame,inputs,third));
        D::Command commands[4]{};
        for(int i=0;i<seats;i++){
            commands[i]=D::decode(inputs[i]);
            assert(third[i]==bool(i%2));
        }
        state.advance(1.f/30,commands,[](D::Signal){});
        if(state.finished(chapter)&&!chapter){
            chapter=true;
            state.start(true,seed,120,120,1.5f,seats);
        }
    };
    unsigned consumed=0;
    bool sawSplit=false,sawBoxing=false,gotHits=false,sawOthers=false;
    for(unsigned frame=1;frame<=hz*250;frame++){
        D::Command local[4]{};
        Packet packet;
        for(int i=0;i<4;i++)packet.data[i]=static_cast<unsigned char>(frame>>(8*i));
        for(int i=0;i<seats;i++){
            D::Command c;
            const auto& w=d.wizardAt(i);
            c.aim=w.aim;
            switch(d.stage){
                case D::Plea:case D::Betrayal:case D::Gloves:case D::Smoke:
                    c.skip=i==seats-1;break;
                case D::Ready:
                    if(d.age>=i*.15){c.hold=d.round==0;c.press=!w.ready;}
                    break;
                case D::Hold:c.hold=d.age<d.delay+.07+i*.076;break;
                case D::Puffs:c.press=frame%((4+i)*rate)==0;break;
                case D::Tunnel:
                    if(i>0)c.move.x=(d.lane(i)+d.tunnel(float(d.age)+1.f/hz)*d.scale()-w.player.x)/(7.2f*d.scale()/hz);
                    break;
                case D::Reward:
                    if(d.round==1)assert(w.bonus==(i?0:3));
                    if(d.round==2)assert(w.bonus==(!i?0:3));
                    break;
                case D::DuelReady:c.press=i==1;break;
                case D::Split:sawSplit=true;break;
                case D::Duel:{
                    const float t=float(frame)/hz+2*3.14159265f*i/seats;
                    c.move={std::sin(t),std::cos(t*.91f)};
                    float best=100;
                    for(const auto& s:d.shades)if(s.life>0){
                        auto v=s.p-w.player;
                        if(v.length()<best){c.aim=v.unit();best=v.length();}
                    }
                    c.hold=w.charge<.94f;c.infuse=true;
                    if(w.health<w.maximum)gotHits=true;
                    if(i&&w.tokens<w.banked)sawOthers=true;
                    break;
                }
                case D::BoxingReady:case D::Boxing:
                    sawBoxing=true;c.left=frame%(10*rate)==0;c.right=frame%(10*rate)==5*rate;break;
                case D::Knockout:{
                    int sum=0;
                    for(int k=0;k<seats;k++)sum+=d.wizardAt(k).landed;
                    assert(sum==D::Goal&&w.landed>0);
                    break;
                }
                case D::Trail:
                    for(int k=0;k<3;k++)if(!(d.mask&(1<<((k+i)%3)))){
                        c.move=(D::traces[(k+i)%3]-w.player).unit();break;
                    }
                    break;
                case D::Miss:case D::Fallen:case D::BoxingMiss:assert(false);break;
                default:break;
            }
            if(shared)local[i]=c;
            else FAstraWire::Write(packet.data+4+10*i,frame,D::encode(c),bool(i%2));
        }
        if(shared){
            d.advance(1.f/hz,local,[](D::Signal){});
            if(d.finished(beyond)&&!beyond){
                beyond=true;d.start(true,seed,120,120,1.5f,seats);
            }
            if(d.stage==D::End)break;
            continue;
        }
        consume(d,beyond,packet,frame);packet.digest=d.digest();history.push_back(packet);
        if(frame%240==0||d.stage==D::End){
            while(consumed<frame){
                const auto& cached=history[consumed];
                consume(replay,replayedBeyond,cached,++consumed);
                assert(replay.digest()==cached.digest);
            }
        }
        if(d.stage==D::End)break;
    }
    assert(sawSplit&&sawBoxing&&sawOthers&&gotHits);
    assert(d.stage==D::End&&beyond&&d.mask==7);
    if(!shared)assert(replayedBeyond&&consumed==history.size());
}
static void couch(){
    for(int seed=0;seed<10;seed++)partyCourse(2,seed,true);
    D d;d.start(false,113,120,120,1.5f,2);
    d.set(D::Ready);
    D::Command pair[2]{};
    auto send=[&](){d.advance(1.f/30,pair,[](D::Signal){});};
    pair[1].hold=true;send();
    assert(d.stage==D::Ready&&d.wizardAt(1).ready&&!d.wizardAt(0).ready);
    pair[0].hold=true;send();assert(d.stage==D::Hold);
    pair[0].hold=false;send();assert(d.stage==D::Miss);
    for(int i=0;i<62;i++)send();
    assert(d.stage==D::Miss);pair[1].hold=false;send();assert(d.stage==D::Ready);
    d.set(D::Duel);
    pair[0].aim={-1,0};pair[0].move={0,1};pair[0].hold=true;
    pair[1].aim={1,0};pair[1].move={0,-1};
    for(int i=0;i<20;i++)send();
    auto& other=d.wizardAt(1);
    assert(d.charge>0&&other.charge==0&&d.aim.x<0&&other.aim.x>0&&d.player.z>other.player.z);
    pair[0].hold=false;pair[1].hold=true;send();
    assert(d.bolts[0].velocity.x<0&&other.charge>0&&d.charge==0);
    pair[1].hold=false;send();
    assert(d.bolts[1].velocity.x>0&&other.charge==0);
    d.set(D::BoxingReady);
    pair[0].left=true;pair[1].right=true;send();
    assert(d.punches==2&&d.hand==-1&&other.hand==1&&other.landed==1);
    send();assert(d.punches==2);
}
static void teams(){
    for(int seats=2;seats<=4;seats++){
        for(int seed=0;seed<10;seed++)partyCourse(seats,seed);
        D d;d.start(false,71,120,120,1.5f,seats);d.set(D::Duel);
        for(int i=0;i<seats;i++){
            d.wizardAt(i).banked=2;d.wizardAt(i).tokens=2;
            d.wizardAt(i).charge=1;
        }
        D::Command cmd[4]{};
        for(int i=0;i<seats;i++)cmd[i].infuse=true;
        d.advance(1.f/30,cmd,[](D::Signal){});
        int shots=0;
        for(const auto& bolt:d.bolts)if(bolt.life>0)++shots;
        assert(shots==3*seats);
        for(int i=0;i<seats;i++){
            assert(d.wizardAt(i).tokens==1);
            d.wound(500,i);
            d.advance(1.f/30,cmd,[](D::Signal){});
            assert(d.stage==(i==seats-1?D::Fallen:D::Duel));
        }
        for(int i=0;i<seats;i++)assert(d.wizardAt(i).tokens==2);
        d.set(D::BoxingReady);cmd[1].left=cmd[1].right=true;
        d.advance(1.f/30,cmd,[](D::Signal){});
        assert(d.wizardAt(1).landed==2&&d.punches==2);
        d.advance(1.f/30,cmd,[](D::Signal){});
        assert(d.punches==2);
    }
}
static void smokeMotion(){
    using Rig=FSmokeMotion;
    for(int seats=1;seats<=4;seats++)for(int seed=0;seed<2;seed++){
        D d;d.start(false,seed,120,120,1.5f,seats);
        d.set(D::Ready);d.set(D::Hold);
        d.age=d.delay-.0001f;
        assert(Rig::pipe(d,-1).heat==1);
        d.age=d.delay;
        assert(Rig::pipe(d,-1).heat==0);
        assert(Rig::pipe(d,0).heat==1);
        d.set(D::Inhale);
        const auto preview=Rig::tube(d,0,3.2f);
        d.set(D::Tunnel);
        assert(preview.centre.x==Rig::tube(d,0,3.2f).centre.x);
        d.sign=seed?1.f:-1.f;
        for(int i=0;i<seats;i++){
            for(int j=-1;j<i;j++)assert((Rig::mark(d,i)-Rig::mark(d,j)).length()>1.18f);
            for(int k=0;k<=18*60;k++){
                d.age=k/60.;
                const auto gate=Rig::tube(d,i,0);
                const auto ahead=Rig::tube(d,i,1.68f);
                const auto lip=Rig::tube(d,i,6.78f);
                assert(std::fabs(lip.centre.x)<.001f&&lip.radius<.061f);
                assert(std::fabs(gate.centre.z-3.6f)<.001f);
                for(int sign:{-1,1}){
                    auto& runner=d.wizardAt(i);
                    runner.player.x=gate.centre.x+sign*(gate.radius-.001f);assert(d.aligned(i));
                    runner.player.x=gate.centre.x+sign*(gate.radius+.001f);assert(!d.aligned(i));
                }
                d.age+=.5;
                assert(std::fabs(ahead.centre.x-Rig::tube(d,i,0).centre.x)<.0001f);
            }
        }
        d.set(D::BoxingReady);D::Command cmd[4]{};
        cmd[0].right=true;d.fists(cmd,.01f);
        cmd[0]={};cmd[0].left=true;d.fists(cmd,.07f);
        assert(d.punches==2&&d.fistsLeft[1]>.12f&&Rig::fistDrive(d.fistsLeft[0])>.97f);
        cmd[0]={};d.fists(cmd,.07f);
        assert(Rig::fistDrive(d.fistsLeft[1])>.97f&&d.fistsLeft[0]>0);
        cmd[0].left=cmd[0].right=true;d.fists(cmd,.03f);
        assert(d.punches==4&&d.fistsLeft[0]==d.fistsLeft[1]&&d.strikes[0]==3&&d.strikes[1]==4);
        d.set(D::BoxingReady);assert(!d.fistsLeft[0]&&!d.fistsLeft[1]);
    }
    float last=0;
    for(int i=0;i<=240;i++){
        const auto toss=Rig::toss(i/120.f);
        assert(toss.travel>=last&&toss.height>=.063f&&toss.height<2.1f);
        last=toss.travel;
    }
    assert(Rig::toss(2).spin==450.f);
    assert(Rig::sweep(-.21f).gather>.98f&&Rig::sweep(.04f).flick>.98f);
    assert(Rig::sweep(.5f).flick==0&&Rig::sweep(-.53f).gather==0);
    // The flashback hand cannot lift until the palm is on the book.
    // The disappearing body must cross the arch before it closes.
    for(int i=0;i<6*120;i++){
        const float t=i/120.f;
        const auto a=Rig::discovery(t);
        const auto e=Rig::escape(t);
        assert(a.dir.length()>.999f&&e.dir.length()>.999f);
        assert(a.reach>=a.lift&&a.step>=0&&a.step<=1);
        if(a.reach>.99f)assert(a.step==0&&a.pos.x==0);
        if(e.body<1&&e.body>0)assert(e.gate>.999f&&e.pos.z<-4.53f);
    }
    assert(Rig::escape(4.8f).body==0&&Rig::escape(4.8f).gate==0);
}
int main(){
    smokeMotion();teams();couch();
    for(int seed=0;seed<30;seed++)fullDuel(seed);
    course(30);course(60);course(120);
    D d;d.start(false,113,120,120,1.5f);d.set(D::Duel);
    d.fire({0,-1},{0,-1},26,270,1);d.collide(d.bolts[0],.16f);
    assert(d.shades[0].life==3830);
    d.charge=1;d.wound(22);assert(d.health==76);
    d.hit=0;d.guard=1;d.wound(22);assert(d.health==76);
    puts("Last Draw: timings, losses, checkpoints, duel, split, boxing, trail, damage, local co-op and 2–4 player reconnects pass.");
}
