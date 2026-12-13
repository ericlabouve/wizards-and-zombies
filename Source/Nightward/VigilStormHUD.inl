using Flight=Night::Stormflight;
const auto& R=PC->Storm;
if(!R.flying()){
    DrawRect(FLinearColor::Black,0,0,W,48*K);
    DrawRect(FLinearColor::Black,0,H-76*K,W,76*K);
    Write(R.stage==Flight::Portal?TEXT("The Pale Tribunal"):TEXT("II     ·     Stormflight"),CX,13*K,1.4f,Gold,true);
    Write(TEXT("Enter / Y    Skip"),W-172*K,15*K,1.f,White);
    FString Line;
    if(R.stage==Flight::Portal)Line=R.count==2?TEXT("Take the other gate. We’ll cut him off at the summit."):TEXT("That’s the storm peak. I know a shorter way.");
    else if(R.stage==Flight::Summit){
        if(R.age<1.84f)Line=TEXT("Storm Peak    ·    High above the Drowned Reliquary");
        else if(R.age<5.14f)Line=TEXT("Aster    ·    Keep up, little bones!");
        else Line=R.age<7.3f?TEXT("The white herd knows the way. Fly!"):TEXT("Catch Aster in 2:30. Hit him with spells to slow him!");
    }else if(R.stage==Flight::Summon)Line=TEXT("Aster    ·    Vyr! Tear the sky out from under them!");
    else if(R.stage==Flight::Lost)Line=R.timedOut?TEXT("Time’s up! Hit Aster to close the gap."):TEXT("The storm’s too strong. Fall back!");
    else if(R.stage==Flight::Crash&&R.age>6.6f)Line=TEXT("No more gates, Aster.");
    Write(Line,CX,H-52*K,1.48f,White,true);
    return;
}
const bool Chase=R.stage==Flight::Race;
const FLinearColor Green(.36f,1,.65f);
DrawRect(Dark,CX-235*K,12*K,470*K,76*K);
if(Chase){
    const int Remaining=FMath::CeilToInt(Flight::ChaseSeconds-R.time);
    Write(FString::Printf(TEXT("Catch Aster    ·    %d m    ·    %d:%02d"),FMath::CeilToInt(R.gap),Remaining/60,Remaining%60),CX,17*K,1.48f,Gold,true);
    const bool Slowed=R.target.slow>0;
    Write(Slowed?FString::Printf(TEXT("Aster slowed    %.1f s    ·    Keep casting"),R.target.slow):TEXT("Auto acceleration    ·    Hit Aster to slow him"),CX,45*K,1.15f,Slowed?Green:White,true);
    DrawRect(Blue,CX-214*K,74*K,428*K*FMath::Clamp(1-R.gap/Flight::StartingGap,0.f,1.f),5*K);
}else{
    Write(FString::Printf(TEXT("Defeat %s    ·    %d / %d"),R.stage==Flight::Aster?TEXT("Aster"):TEXT("Vyr"),FMath::CeilToInt(R.target.hp),int(R.target.maxHp)),CX,20*K,1.38f,Gold,true);
    DrawRect(FLinearColor(1,.17f,.08f),CX-210*K,55*K,420*K*R.target.hp/R.target.maxHp,7*K);
}
if(FMath::Abs(R.turn)>.18f){
    DrawRect(Dark,CX-90*K,95*K,180*K,33*K);
    const bool Sharp=FMath::Abs(R.turn)>.55f;
    Write(R.turn<0?(Sharp?TEXT("‹‹  Sharp left"):TEXT("‹  Bank left")):(Sharp?TEXT("Sharp right  ››"):TEXT("Bank right  ›")),CX,100*K,1.2f,Sharp?Gold:White,true);
}
for(const auto& Bolt:R.bolts)if(Bolt.active&&Bolt.warning>0){
    DrawRect(Dark,CX-200*K,H-170*K,400*K,40*K);
    Write(FString::Printf(TEXT("P%d     %s     Dodge!"),Bolt.player+1,Bolt.fire?TEXT("Fire"):TEXT("Lightning")),CX,H-162*K,1.3f,Gold,true);
    break;
}
for(int I=0;I<R.count;I++){
    if(PC->bFirstPerson&&I!=Seat)continue;
    const auto& Rider=R.players[I];
    const float Left=I?W-365*K:20*K;
    if(Rider.sentry.active){
        DrawRect(Dark,Left,H-179*K,345*K,29*K);
        Write(FString::Printf(TEXT("Seed Sentry    %d / %d pods"),Rider.sentry.ammo,Night::SentryCapacity),
              Left+12*K,H-175*K,1.02f,Rider.sentry.ammo<=10?Gold:Green);
    }
    DrawRect(Dark,Left,H-149*K,345*K,132*K);
    Write(FString::Printf(TEXT("P%d   %d HP    %d MP    %d km/h"),I+1,FMath::CeilToInt(Rider.hp),int(Rider.mana),FMath::RoundToInt(Rider.speed*3.6f)),Left+12*K,H-145*K,1.16f,White);
    DrawRect(FLinearColor(.96f,.22f,.13f),Left+12*K,H-121*K,320*K*Rider.hp/Rider.maxHp,4*K);
    DrawRect(Blue,Left+12*K,H-114*K,320*K*Rider.mana/Rider.maxMana,4*K);
    if(Rider.hp<=0){Write(TEXT("Down until the next fight"),Left+12*K,H-98*K,1.15f,White);continue;}
    Write(Rider.locked?TEXT("Locked"):TEXT("Line up"),Left+12*K,H-105*K,1.08f,Rider.locked?Green:White);
    Write(Rider.guard>0||Rider.shield>0?TEXT("Shielded"):Rider.haste>0?TEXT("Haste"):TEXT(""),Left+128*K,H-105*K,1.04f,Blue);
    Write(Rider.turbo>0?TEXT("Surge"):FString::Printf(TEXT("Drift %d%%"),FMath::RoundToInt(100*Rider.drift)),Left+235*K,H-105*K,1.04f,Gold);
    const auto SpellRow=[&](int Slot,float Y){
        const bool Deployed=Rider.sentry.active&&Rider.sentry.slot==Slot;
        const bool Ready=!Deployed&&Rider.cooldown[Slot]<=0&&Rider.mana>=Night::spellManaCost(Slot);
        Write(FString::Printf(TEXT("%d    %s"),(Slot+1)%10,*Txt(Rider.spell(Slot).name)),Left+12*K,Y,1.03f,Slot==Rider.equipped?Gold:White);
        const FString Status=Deployed?FString(TEXT("Deployed")):Rider.cooldown[Slot]>0?FString::Printf(TEXT("%.1f s"),Rider.cooldown[Slot]):Ready?TEXT("Ready"):TEXT("Low MP");
        Write(Status,Left+235*K,Y,1.01f,Ready?Green:Blue);
    };
    SpellRow(0,H-84*K);SpellRow(1,H-63*K);SpellRow(Rider.equipped,H-42*K);
}
DrawRect(Dark,CX-264*K,H-113*K,528*K,96*K);
Write(TEXT("Hold ")+Keys(VigilInput::Primary)+(Chase?TEXT(" when locked to slow Aster"):TEXT(" when locked to attack")),CX,H-106*K,1.12f,White,true);
Write(Keys(VigilInput::Special)+TEXT("   Equipped     ")+Keys(VigilInput::NextSpell)+TEXT("   Cycle     1–0   Cast"),CX,H-78*K,1.04f,Gold,true);
if(Chase&&R.time<8)Write(TEXT("WASD / Stick   Fly     Space / LT   Drift"),CX,H-52*K,1.04f,Blue,true);
else Write(Chase?TEXT("Catch Aster, then defeat him and Vyr."):Keys(VigilInput::Ward)+TEXT("   Defense     Dodge the red rings"),CX,H-52*K,1.04f,Blue,true);
