// Camera space is derived from this horizontal offset only after the relay's
// canonical frames have been applied. Nothing here can change a player's aim.
struct FMovementPreview {
    Night::V Offset{},Previous{};
    bool Valid=false,Moving=false;

    void Update(const Night::Simulation& game,int seat,Night::V input,bool sprint,float dt){
        const auto& hero=game.party[seat];
        const auto& state=game.player(seat);
        const Night::V confirmed=hero.p-Previous;
        if(!(dt>0&&dt<=.05f)||!game.online||hero.hp<=0||state.executeLeft>0||
           state.dodgeLeft>0||state.counterChain.left>0||state.windup>0||state.primaryCharge>0||
           game.mounted(seat)||game.soaring(seat)||game.surfing(seat)||
           (Valid&&confirmed.dot(confirmed)>.25f)){
            *this={};return;
        }

        // One 30 Hz input interval. Subtract confirmed travel exactly once
        // and ease any residual back toward the current direction in 35 ms.
        const float length=input.length();
        const Night::V velocity=input*((sprint?7.f:5.1f)*hero.boost/Night::high(1,length));
        const float lead=Night::low(1.f/30,.18f/Night::high(1,velocity.length()));
        const float decay=std::exp(-dt/.035f);
        const float limit=length>0&&!Moving&&Offset.length()<.04f?.04f:.18f;
        if(Valid)Offset=Offset+velocity*dt-confirmed;
        Offset=Offset*decay+velocity*(lead*(1-decay));
        const float distance=Offset.length();
        if(distance>limit)Offset=Offset*(limit/distance);
        const Night::V next=hero.p+Offset;
        if(distance<.001f||!game.inBounds(next)||!game.clear(hero.p,next,.41f))Offset={};
        Previous=hero.p;Moving=length>0;Valid=true;
    }
};
