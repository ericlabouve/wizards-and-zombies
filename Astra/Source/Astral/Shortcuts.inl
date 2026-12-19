// Fixed keyboard shortcuts never pass through the remappable layout.
bool ShortcutsAvailable()const{return !Editing&&!WorkshopTyping&&!BindingActive();}
void AudioShortcut(bool music){
    if(music)MusicMode=(MusicMode+2)%3;
    else SoundEnabled=!SoundEnabled;
    Preferences(true);
    if(Menu||InGamePanel)return;
    if(music)Notify(MusicMode==0?TEXT("Music off"):MusicMode==1?TEXT("Music soft"):TEXT("Music full"));
    else Notify(SoundEnabled?TEXT("Sound on"):TEXT("Sound off"));
}
void GlobalShortcuts(){
    if(!ShortcutsAvailable())return;
    if(Tap(EKeys::V)||Tap(EKeys::F3))ShowFPS=!ShowFPS;
    if(Tap(EKeys::M))AudioShortcut(false);
    if(Tap(EKeys::N))AudioShortcut(true);
}
int NumberSlot()const{
    static const FKey Keys[]={EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five,
                              EKeys::Six,EKeys::Seven,EKeys::Eight,EKeys::Nine,EKeys::Zero};
    for(int i=0;i<10;i++)if(Tap(Keys[i]))return i;
    return -1;
}
// Submit a tap through the usual fixed-step or party queue. The simulation
// still owns cooldowns, mana spending, charge release and the actual cast.
int DirectSlot(int who,int& equipped){
    if(!ShortcutsAvailable())return -1;
    const int index=NumberSlot();
    if(index<0)return -1;
    const auto& player=G.player(who);
    if(!(player.learned&(1<<index))){Notify(TEXT("Spell locked"));return -1;}
    if(player.castMana<Night::spellManaCost(index)){Notify(TEXT("Gathering mana"));return -1;}
    if(index>=2)equipped=index;
    return index;
}
