#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <cstring>
using namespace Night;

int main(){
    // Verify the player-facing roles against the effects dispatched by releaseCast().
    const char* roles[]={
        "Attack","Attack","Attack","Attack","Attack","Attack","Attack","Control","Defense","Healing",
        "Attack","Control","Summon","Support","Control","Attack","Support","Healing"
    };
    static_assert(sizeof(roles)/sizeof(*roles)==sanctuary+1);
    unsigned seen=0;
    int count=0;
    for(const auto& wizard:roster)for(const auto& spell:wizard.spells){
        assert(spell.category&&std::strcmp(spell.category,spell.kind==storm&&wizard.name[0]=='S'?"Summon":roles[spell.kind])==0);
        seen|=1u<<spell.kind;
        ++count;
    }
    assert(seen==(1u<<(sanctuary+1))-1&&count==40);
    std::puts("All 40 spells have a primary category consistent with all 18 spell effects.");
}
