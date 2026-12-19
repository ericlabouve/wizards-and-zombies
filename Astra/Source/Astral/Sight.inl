// Use the same contact on the living rig for the wand bolt and both lenses.
// Anchors are in the Blender bind pose (metres), before the clip transform.
// Ignore horns, clocks, dangling tails and the extra height of raised wings.
struct FAnatomy {int Joint;float Forward,Up;};
FVector Chest[10]{};
int32 ChestFrame[10]{};
void TraceAnatomy(int Id,int Bone,FVector Origin,const FQuat& Turn,FVector Size){
    constexpr FAnatomy Core[]={{0,0,0},{1,.13f,2.93f},{0,1.25f,.63f},{2,.74f,2.89f},
        {0,1.29f,.95f},{2,.27f,2.68f},{1,.17f,3.5f},{0,1.27f,.82f},{2,.2f,1.72f},{0,.28f,1.55f}};
    if(Id<1||Id>9||Bone!=Core[Id].Joint)return;
    Chest[Id]=Origin+Turn.RotateVector(FVector(Core[Id].Forward,0.,Core[Id].Up)*Size);
    ChestFrame[Id]=int32(GFrameCounter);
}
FVector GuardianHeart(int Id,V At,float Lift,float Scale)const{
    if(Id<1||Id>9)return Pos(At,Lift+1.4f);
    const auto Contact=Chest[Id];
    const float Center[]={0,2.93f,2.73f,2.89f,2.76f,2.87f,3.5f,2.71f,1.72f,1.55f};
    const FVector Fallback=Pos(At,Lift+Center[Id]*Scale);
    if(ChestFrame[Id]>0 && int32(GFrameCounter)-ChestFrame[Id]<=1 &&
       FVector::DistSquared2D(Contact,Fallback)<9.*Scale*Scale &&
       FMath::Abs(Contact.Z-Fallback.Z)<2.1*Scale)return Contact;
    return Fallback;
}
FVector BossContact(V at)const{
    const auto& d=G.dragon;
    const bool secondary=d.round==4&&G.twinsApart()&&(at-G.court.twin).length()<(at-d.p).length();
    const bool moon=d.round==4&&(secondary||G.court.moonOnly);
    return GuardianHeart(moon?7:d.round,secondary?G.court.twin:d.p,d.height,
                         d.round==6?1.f:d.scale*(moon?.81f:1.f));
}
FVector EnemyContact(int id)const{
    const auto& e=G.dead[id];
    if(G.newt.slot==id+1)return GuardianHeart(9,G.newt.point,0,1);
    if(G.ink.slot==id+1)return GuardianHeart(8,e.p,e.entryLift,1);
    return Pos(e.p,e.entryLift+(e.type==2?1.83f:1.23f));
}
FVector FocusImpact(V at,float defaultHeight)const{
    const auto& d=G.dragon;
    if(d.round>0&&d.state>=2&&d.state<=7&&((at-d.p).length()<1.6f||
       (G.twinsApart()&&(at-G.court.twin).length()<1.6f)))return BossContact(at);
    if(G.ink.slot>0&&(at-G.dead[G.ink.slot-1].p).length()<.9f)return EnemyContact(G.ink.slot-1);
    if(G.newt.slot>0&&(at-G.newt.point).length()<.9f)return EnemyContact(G.newt.slot-1);
    return Pos(at,defaultHeight);
}
bool FocusContact(FVector& contact)const{
    const auto& state=G.player(Seat);
    if(!Focus||AimMode!=1||!state.autoLocked||!G.targetAlive(state.target)||
       Cinema()||G.soaring(Seat)||G.party[Seat].hp<=0||G.won||G.over)return false;
    contact=state.target==Night::MaxDead?BossContact(G.focusPoint(Seat,state.target)):EnemyContact(state.target);
    return true;
}
