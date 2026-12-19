// Presentation-only history. Heading tracks attention, which can be quite
// different from travel when making space between swipes or hitting a wall.
static constexpr float HordeAnkle=.120f;
inline static constexpr const char* DeathBoots[][2]={
    {"ABoot4_0","ABoot4_1"},{"ABoot5_0","ABoot5_1"},{"ABoot6_0","ABoot6_1"}};
struct FHordeTravel {
    V Last{};
    float At=0,Phase=0,Speed=0,Weight=0,Heading=0,Turn=0,Brake=0;
    float Ahead=1,Across=0,Stride=0,Duty=.5f;
    float ShoveAge=1,ShoveX=0,ShoveY=0;
};
FHordeTravel HordeTravel[Night::MaxDead]{};

void TrackHorde(int slot,const Night::Actor& a,bool reset,float dt,float heading,
                const FQuat& facing,float seed,float scale,float variation){
    auto& m=HordeTravel[slot];
    const V delta=a.p-m.Last;
    m.Last=a.p;
    // A slot can be reused in the same frame. Do not interpret a spawn,
    // a portal or a story cut as a very long footstep.
    const float elapsed=G.age-m.At;
    if(reset||delta.dot(delta)>1.44f||elapsed<0||elapsed>.2f){
        m=FHordeTravel{};
        m.Last=a.p;
        m.At=G.age;
        m.Heading=heading;
        m.Phase=FMath::Fmod(seed,2*PI);
        return;
    }
    // At 120 Hz the same simulation tick can be presented twice. Sampling
    // both as position updates would alternate braking and accelerating.
    if(dt<=0||elapsed<=0)return;
    m.At=G.age;
    dt=elapsed;
    const float turn=FMath::FindDeltaAngleDegrees(m.Heading,heading);
    m.Heading=heading;
    const float blend=1.f-FMath::Exp(-dt*17.f);
    if(a.mind.shoveLeft>0){
        m.ShoveAge=Sim::ShoveTime-a.mind.shoveLeft;
        const FVector push=facing.UnrotateVector(FVector(-a.mind.shove.z,a.mind.shove.x,0));
        const float mass=a.type==2?.72f:1.f;
        const float strength=mass/FMath::Max(1.65f,float(push.Size()));
        m.ShoveX=float(push.X)*strength;
        m.ShoveY=float(push.Y)*strength;
    }else m.ShoveAge=FMath::Min(1.f,m.ShoveAge+dt);
    // Ice freezes the gait. A forced slide still has its own impulse and
    // replant pose, but never winds the stride through several steps.
    if(m.ShoveAge<Sim::ShoveTime){
        m.Weight*=1.f-blend;
        m.Turn*=1.f-blend;
        m.Speed=m.Brake=0;
        return;
    }
    if(a.stun>0)return;
    const float distance=delta.length();
    const float previous=m.Speed;
    const float observed=FMath::Min(distance/dt,FMath::Max(1.f,a.speed*1.3f));
    m.Speed+=(observed-m.Speed)*blend;
    m.Brake=FMath::Clamp(m.Brake*(1.f-.75f*blend)+(previous-m.Speed)/2.7f,0.f,1.f);
    m.Turn+=(FMath::Clamp(turn/(dt*310.f),-1.f,1.f)-m.Turn)*blend;
    // Follow movement in the rig's local plane, including backward steps.
    // Low-pass corrections at wall contacts and when simulation ticks span
    // several render frames. Rest retains the last foot heading.
    if(distance>.0001f){
        const FVector travel=facing.UnrotateVector(FVector(-delta.z,delta.x,0));
        m.Ahead+=(float(travel.X)/distance-m.Ahead)*blend;
        m.Across+=(float(travel.Y)/distance-m.Across)*blend;
    }
    const bool runner=a.type==1,brute=a.type==2;
    const float speed=m.Speed/scale;
    const float sidestep=FMath::Abs(m.Across);
    m.Weight=FMath::Clamp(speed/(runner?1.42f:brute?.73f:1.19f)+.44f*sidestep*speed,0.f,1.f);
    // The watcher limps, the runner briefly leaves the ground mid-stride
    // and the brute plants both feet through its heavy weight transfer.
    // Preserve the speed of the planted foot as cadence and reach change.
    const float sprint=FMath::SmoothStep(1.22f,2.68f,speed);
    m.Duty=runner?.508f-.14f*sprint:brute?.57f:.53f;
    const float cadence=(runner?10.35f:brute?5.6f:6.85f)+.49f*variation;
    const float reach=FMath::Clamp(speed*PI*m.Duty/cadence,.109f,brute?.292f:.285f);
    const float width=runner?.124f:brute?.141f:.121f;
    m.Stride=FMath::Min(reach,width/FMath::Max(.01f,sidestep));
    m.Phase+=FMath::Min(dt*(runner?21.f:brute?14.f:19.f),
                         distance*PI*m.Duty/(scale*m.Stride));
    if(m.Phase>=2*PI)m.Phase-=2*PI;
}
