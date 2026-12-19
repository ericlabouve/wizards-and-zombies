// A fire channel can produce damage every step. Sum short bursts without
// restarting the animation on each tick. One independent clock per caster,
// so an ally's shot cannot recolour or cancel a player's hit.
struct FArmorContact {
    float Start=-100,Amount=0;
    int School=5;
    static constexpr float Span=.36f,Group=.104f;
    bool Record(float now,float damage,int school){
        if(!(damage>0))return false;
        if(now>=Start&&now-Start<Group&&School==school){
            Amount+=damage;
            return false;
        }
        Start=now;Amount=damage;School=school;
        return true;
    }
    bool Live(float now)const{return Amount>0&&now>=Start&&now-Start<Span;}
    // Distance along a unit vector from the aim point out toward the caster.
    // The caller supplies radius² - perpendicular distance². A miss (or a
    // shell entirely behind the strike) falls back to the next bone.
    static float ShellDistance(float along,float remainder){
        if(remainder<=0)return 0;
        const float distance=along+std::sqrt(remainder);
        return distance>0?distance:0;
    }
};
