// Nacre visits once. Her seven pearls remain in the palace for the run.
// Index zero is the open court. Indices 1–6 follow the seal and dial order.
    struct {
        int serial,mask,lastWave;
        float introduction,trial,chorus,flight;
    } nacre;
    static constexpr float Passage=6.5f,PearlReach=1.28f;
    static constexpr V Pearls[7]={
        {8,-4.5f},   // Behind the eastern obelisk in the starting court
        {-21,-5},    // North of the Loom, tucked behind the spindle
        {21,1},      // Looking into the great shell of the Pearl Arcade
        {-12,-21},   // Behind the Archive's lectern
        {21,-9.5f},  // Far southern corner of the Well of Hours
        {10,21},     // Across from the lanterns of the eastern barge
        {-4.5f,-21}  // At the western foot of the Crown of Noon
    };
    bool whaleScene()const{return map==4&&!training&&nacre.introduction>0;}
    void callNacre(){
        if(map!=4||training||wave<2||nacre.serial)return;
        // A guardian can pursue the party between waves. Start the
        // cinematic only at a quiet intermission after combat.
        if(dragon.state!=0&&dragon.state!=8&&dragon.state!=10)return;
        nacre.serial=1;nacre.lastWave=wave;
        nacre.introduction=Passage;nacre.trial=1;
    }
    void tickNacre(float dt){
        if(map!=4||training||!nacre.serial)return;
        nacre.flight=low(17,nacre.flight+dt);
        if(nacre.introduction>0||!nacre.trial)return;
        for(int j=0;j<7;j++){
            const int bit=1<<j;
            if((nacre.mask&bit)||(j&&!(opened&(bit>>1))))continue;
            for(int i=0;i<localPlayers;i++){
                const auto& a=party[i];
                if(a.hp<=0)continue;
                const V delta=Pearls[j]-a.p;
                if(delta.dot(delta)>PearlReach*PearlReach||!clear(a.p,Pearls[j],.02f))continue;
                nacre.mask|=bit;
                break;
            }
        }
        // These two snapshot fields are now flags. Only starting a new
        // run can clear the party's discoveries or close the passage.
        if(nacre.mask==127){nacre.trial=0;nacre.chorus=1;}
    }
    // The collection survives a rewind. Both ends must be open again
    // before a flight can land behind the northern seal.
    bool passageReady()const{return nacre.chorus&&(!crossing.revolutions||(opened&48)==48);}
    void snapshotNacre(float* out)const{
        if(map!=4||training||!nacre.serial){
            for(int i=0;i<20;i++)out[i]=0;
            return;
        }
        out[0]=nacre.serial;out[1]=nacre.introduction;out[2]=nacre.trial;
        out[3]=nacre.mask;out[4]=passageReady();
        for(int i=0;i<7;i++){
            out[5+i*2]=Pearls[i].x;out[6+i*2]=Pearls[i].z;
        }
        out[19]=nacre.lastWave;
    }
