// Use the same contact on the living rig for the wand bolt and both lenses.
// Anchors are in the Blender bind pose (metres), before the clip transform.
// Ignore horns, clocks, dangling tails and the extra height of raised wings.
struct FAnatomy {int Joint;float Forward,Up;};
FVector Chest[10]{};
int32 ChestFrame[10]{};
FVector MarkAnchor[8][3]{};
int32 MarkFrame[8][3]{};
void TraceAnatomy(int Id,int Bone,FVector Origin,const FQuat& Turn,FVector Size){
    constexpr FAnatomy Core[]={{0,0,0},{1,.13f,2.93f},{0,1.25f,.63f},{2,.74f,2.89f},
        {0,1.29f,.95f},{2,.27f,2.68f},{1,.17f,3.5f},{0,1.27f,.82f},{2,.2f,1.72f},{0,.28f,1.55f}};
    // Bind-space sockets sampled from the Blender court bank. The arm
    // follows a different joint from the eye, even during lunges and rolls.
    if(Id>=1&&Id<=7){
        struct FSocket{int Joint;float X,Y,Z;};
        constexpr FSocket Sockets[7][3]={
            {{1,.54f,0,3.10f},{28,.23f,-1.51f,1.64f},{0,.54f,0,1.84f}},
            {{0,1.66f,.33f,.05f},{1,.4f,-2.87f,-.05f},{0,.62f,0,-.17f}},
            {{3,2.31f,-.16f,3.95f},{5,.93f,-.32f,2.1f},{2,.77f,.04f,2.65f}},
            {{0,1.51f,0,.57f},{1,.5f,-2.95f,.02f},{0,.64f,0,.16f}},
            {{2,.65f,.17f,3.21f},{49,.39f,-2.02f,2.58f},{6,.72f,.16f,2.19f}},
            {{2,.49f,-.04f,4.14f},{156,1.03f,-1.21f,2.69f},{1,.41f,.03f,2.82f}},
            {{0,1.59f,0,.51f},{1,.55f,-2.92f,.07f},{0,.63f,0,.19f}}
        };
        for(int part=0;part<3;++part){
            const auto& sock=Sockets[Id-1][part];
            if(Bone!=sock.Joint)continue;
            MarkAnchor[Id][part]=Origin+Turn.RotateVector(FVector(sock.X,sock.Y,sock.Z)*Size);
            MarkFrame[Id][part]=int32(GFrameCounter);
        }
    }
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
FVector BossContact(V at,int Mark=0)const{
    const auto& d=G.dragon;
    if(G.adventure)return Pos(d.p,1.42f*G.rivalScale());
    if(G.map<3)return SurvivalContact();
    const bool secondary=d.round==4&&G.twinsApart()&&(at-G.court.twin).length()<(at-d.p).length();
    const bool moon=d.round==4&&(secondary||G.court.moonOnly);
    const int rig=moon?7:d.round;
    if(Mark>0&&Mark<=3&&rig>=1&&rig<=7&&MarkFrame[rig][Mark-1]>0&&
        int32(GFrameCounter)-MarkFrame[rig][Mark-1]<=1)
        return MarkAnchor[rig][Mark-1];
    return GuardianHeart(rig,secondary?G.court.twin:d.p,d.height,
                         d.round==6?1.f:d.scale*(moon?.81f:1.f));
}
FVector EnemyContact(int id)const{
    if(id>=Sim::FirstKeeper&&G.inForest())return SurvivalKeeperContact(id-Sim::FirstKeeper);
    const auto& e=G.dead[id];
    if(G.adventure&&e.type>=3)return Pos(e.p,e.type==3?.82f:1.28f);
    if(G.newt.slot==id+1)return GuardianHeart(9,G.newt.point,0,1);
    if(G.ink.slot==id+1)return GuardianHeart(8,e.p,e.entryLift,1);
    return Pos(e.p,e.entryLift+(e.type==2?1.83f:1.23f));
}
FVector FocusImpact(V at,float defaultHeight,int Caster=-1)const{
    const auto& d=G.dragon;
    // A grove strike records the keeper's ground position. The trunk can
    // already have advanced by one simulation tick when a cast is drawn.
    const int keeper=KeeperAtImpact(at);
    if(keeper>=0)return SurvivalKeeperContact(keeper);
    if((G.adventure||d.round>0)&&((d.state>=2&&d.state<=7)||
       (G.map<3&&(d.state==13||d.state==14)))&&((at-d.p).length()<1.6f||
       (G.twinsApart()&&(at-G.court.twin).length()<1.6f)))return BossContact(at,Caster>=0&&Caster<G.localPlayers?G.player(Caster).weakPoint:0);
    if(G.ink.slot>0&&(at-G.dead[G.ink.slot-1].p).length()<.9f)return EnemyContact(G.ink.slot-1);
    if(G.newt.slot>0&&(at-G.newt.point).length()<.9f)return EnemyContact(G.newt.slot-1);
    return Pos(at,defaultHeight);
}
bool FocusContact(FVector& contact)const{
    const auto& state=G.player(Seat);
    if(SweepLeft>0||!Focus||AimMode==2||!state.autoLocked||!G.targetAlive(state.target)||
       Cinema()||G.soaring(Seat)||G.party[Seat].hp<=0||G.won||G.over)return false;
    contact=state.target==Night::MaxDead?BossContact(G.focusPoint(Seat,state.target),state.weakPoint):EnemyContact(state.target);
    return true;
}
