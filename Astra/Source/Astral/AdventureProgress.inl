// Browser loadArena(..., carry) retains the departing party's spells. Native
// chapter starts rebuild the simulation, so keep just the non-transient parts
// across that synchronous boundary. Never read device saves into relay state.
struct FAdventureProgress {
    struct Entry {int wizard=0,xp=0,learned=0;};
    Entry seats[4]{};
    int chapter=0,count=0;
    void carry(const Night::Simulation& from,int next){
        chapter=next;
        count=from.localPlayers;
        for(int i=0;i<count;i++){
            const auto& ps=from.player(i);
            seats[i]={from.party[i].type,ps.xp,ps.learned};
        }
    }
    void apply(Night::Simulation& game,int next){
        const int base=Night::totalXPForLevel(next);
        const bool continuous=chapter==next&&count==game.localPlayers;
        for(int i=0;i<game.localPlayers;i++){
            const auto& record=seats[i];
            if(continuous&&record.wizard==game.party[i].type)
                game.restoreProgress(record.xp>base?record.xp:base,record.learned,i);
            else game.restoreProgress(base,0,i);
        }
        *this={};
    }
};
