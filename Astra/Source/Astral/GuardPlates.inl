// The split is cosmetic. A displayed fraction of health drives it on
// every peer, with no additional simulation events or equipment state.
struct FGuardPlates {
    unsigned Worn=0,Cracked=0,Gone=0;
    static FGuardPlates Fit(int slot,int model,float hp,float maximum){
        const float life=maximum>0.f?hp/maximum:0.f;
        const unsigned first=slot%2==0?2u:1u;
        FGuardPlates state;
        // Some ordinary dead arrive unarmoured. Runners wear one guard,
        // and brutes lose the shells on their two arms at separate times.
        if(model==4&&slot%3!=0)return state;
        state.Worn=model==6?3u:first;
        if(life<.83f)state.Cracked=first;
        if(life<.58f)state.Gone=first;
        if(model==6&&life<.49f)state.Cracked=3u;
        if(life<.21f)state.Gone=state.Worn;
        return state;
    }
    unsigned Breaking(FGuardPlates next)const{return Worn&~Gone&next.Gone;}
};
