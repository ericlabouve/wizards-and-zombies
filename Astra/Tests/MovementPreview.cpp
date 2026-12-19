#include <cassert>
#include <cmath>
#include <cstdio>
#include "../../Source/Nightward/Simulation.h"
#include "../Relay/wire.inl"
#include "../Source/Astral/MovementPreview.inl"

static Night::Simulation game;
int main(){
    const int picks[]={0,1,2,3};
    game.start(0,4,113,true);
    game.configureOnline(2,picks);
    game.training=true;
    game.party[1].p={0,9};
    FMovementPreview motion;
    const Night::V forward{0,-1};
    const float dt=1.f/60;
    motion.Update(game,1,forward,false,dt);
    assert(motion.Offset.z<0&&motion.Offset.length()<=.04001f);
    for(unsigned frame=1;frame<=90;++frame){
        unsigned char bytes[24]={};
        bytes[0]=frame;
        const Night::V direction=frame<=15?forward:frame<=30?Night::V{0,1}:Night::V{};
        for(int i=0;i<2;++i)FAstraWire::Write(bytes+4+10*i,frame,{i?direction:Night::V{},forward,0,-1,8},false);
        motion.Update(game,1,direction,true,dt);
        const auto predicted=motion.Offset;
        assert(FAstraWire::Apply(game,bytes,sizeof bytes,frame));
        const unsigned digest=FAstraWire::Check(game);
        motion.Update(game,1,direction,true,dt);
        assert(digest==FAstraWire::Check(game));
        assert(motion.Offset.length()<=.18001f);
        if(frame==6)assert(motion.Offset.z>predicted.z&&motion.Offset.z<0);
        if(frame==25)assert(motion.Offset.z>0);
    }
    assert(motion.Offset.length()==0);
    game.party[1].p.x+=1.f;
    motion.Update(game,1,forward,false,dt);
    assert(!motion.Valid&&motion.Offset.length()==0);
    motion.Update(game,1,forward,false,.051f);
    assert(!motion.Valid);
    game.player(1).dodgeLeft=.2f;
    motion.Update(game,1,forward,false,dt);
    assert(!motion.Valid);
    game.player(1).dodgeLeft=0;
    game.activeMap.count=1;
    game.activeMap.walls[0]={7.5f,4,.9f,12,5};
    game.party[1].p={7.5f-.45f-.42f,4};
    for(int i=0;i<20;++i)motion.Update(game,1,{1,0},false,dt);
    assert(motion.Valid&&motion.Offset.length()==0);
    motion.Update(game,1,{-1,0},false,dt);
    assert(motion.Offset.x<0);
    puts("Camera offset, reconciliation, wall, reset and lockstep checks passed");
}
