// Inside Simulation. The mirrors sit along opposite outer walls, so walking
// straight into either mirror carries the same heading out of its partner.
struct AbbeyMirror { V center, inward; int room; };
static constexpr AbbeyMirror AbbeyPairs[4]={
    {{-22.65f,7},{1,0},2},{{22.65f,10},{-1,0},3},      // Crypt / Chapel
    {{-5.3f,22.65f},{0,-1},4},{{-5.3f,-22.65f},{0,1},1} // Bell Court / Sanctum
};
bool crossAbbeyMirror(int who,V previous){
    auto& hero=party[who];
    for(int i=0;i<4;i++){
        const auto& gate=AbbeyPairs[i];
        const auto& exit=AbbeyPairs[i^1];
        const int pair=(1<<gate.room)|(1<<exit.room);
        if(!(opened&(1<<gate.room)))continue;
        const V across={-gate.inward.z,gate.inward.x};
        const float to=(hero.p-gate.center).dot(gate.inward);
        if((opened&pair)!=pair){
            // Stop short of dormant glass, including on a sideways approach.
            // A partner can unlock the exit without trapping us behind it.
            if(to<.17f&&absVal((hero.p-gate.center).dot(across))<2.08f)
                hero.p=hero.p+gate.inward*(.17f-to);
            continue;
        }

        // Sweep to the silvered surface. Merely standing near a mirror,
        // strafing past it or emerging from one must never send you back.
        const float from=(previous-gate.center).dot(gate.inward);
        if(from<=0||to>0)continue;
        const V hit=previous+(hero.p-previous)*(from/(from-to));
        const float lane=(hit-gate.center).dot(across);
        if(absVal(lane)>1.78f)continue;

        // Preserve the player's lane when possible. If the exit is crowded,
        // look for clear footing on the same threshold, never across a wall.
        const float radius=mounted(who)?MountedRadius:.41f;
        const float lanes[]={clamp(lane,-1.4f,1.4f),0,-1.35f,1.35f};
        float best=-1;
        V landing={};
        for(float offset:lanes){
            const V sill=exit.center+across*offset;
            const V p=sill+exit.inward*1.55f;
            if(!inBounds(p)||!accessible(p)||!clear(sill,p,radius))continue;
            float safety=1;
            auto avoid=[&](V other,float range){
                const V gap=p-other;
                safety=low(safety,gap.dot(gap)/(range*range));
            };
            for(int j=0;j<partySize();j++)if(j!=who&&party[j].hp>0)avoid(party[j].p,1.12f);
            for(const auto& e:dead)if(e.hp>0)avoid(e.p,e.type==2?2.1f:1.4f);
            if(dragon.hp>0)avoid(dragon.p,dragon.scale*2.15f);
            if(safety>best){landing=p;best=safety;}
            if(safety>=1)break;
        }
        if(best<0)return false;
        auto& ps=player(who);
        hero.p=landing;
        ps.target=-1;
        ps.autoLocked=false;
        if(best<1)ps.invulnerable=high(ps.invulnerable,.5f);
        emit(BlinkTravel,who,hit,landing,1,-1);
        return true;
    }
    return false;
}
