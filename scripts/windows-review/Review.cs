using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Threading;
using System.Windows.Media.Imaging;
using Microsoft.Win32;

class Review {
    class Shot {
        public string file, start="0", length="", text="";
        public override string ToString(){return Path.GetFileName(file);}
    }
    readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    string runtime, resources, batch, previewHash, manifestHash, planHash, output;
    Window window;
    List<Shot> shots=new List<Shot>();
    bool loading, playing, ticking, busy;
    ListBox files;
    MediaElement video;
    Slider seek;
    JavaScriptSerializer json=new JavaScriptSerializer();
    Dictionary<string,object> looks;
    string[] lookKeys;
    T Get<T>(string id) where T:class {return (T)window.FindName(id);}
    Button Btn(string id){return Get<Button>(id);}
    TextBox Box(string id){return Get<TextBox>(id);}
    ComboBox Combo(string id){return Get<ComboBox>(id);}
    void Say(string s){Get<TextBlock>("Status").Text=s;}
    string Preview {get{return Path.Combine(batch,"preview-01.mp4");}}
    string Hash(string path){
        using(var a=SHA256.Create())using(var f=File.OpenRead(path))
            return BitConverter.ToString(a.ComputeHash(f)).Replace("-","").ToLowerInvariant();
    }
    void Reset(){
        if(loading)return;
        batch=null; Btn("Export").IsEnabled=false;
        video.Close();video.Source=null;playing=false;Get<TextBlock>("Hint").Visibility=Visibility.Visible;
        seek.Value=0; Say("برای دیدن تغییرها، پیش‌نمایش تازه بساز.");
    }
    void Select(){
        var s=files.SelectedItem as Shot;
        loading=true;
        Box("Offset").Text=s==null?"":s.start;
        Box("Length").Text=s==null?"":s.length;
        Box("Label").Text=s==null?"":s.text;
        foreach(var k in new[]{"Offset","Length","Label"})Box(k).IsEnabled=s!=null;
        loading=false;
    }
    void Refresh(int i){
        files.Items.Refresh();files.SelectedIndex=Math.Min(i,shots.Count-1);Select();Reset();
    }
    void Add(string[] paths){
        if(paths.Length+shots.Count>12){Say("حداکثر ۱۲ ویدیو انتخاب کن.");return;}
        foreach(var path in paths)shots.Add(new Shot{file=path});
        Refresh(shots.Count-1);
    }
    void Move(int delta){
        int i=files.SelectedIndex;
        if(i<0||i+delta<0||i+delta>=shots.Count)return;
        var s=shots[i];shots.RemoveAt(i);
        if(delta!=0)shots.Insert(i+delta,s);
        Refresh(i+delta);
    }
    double Seconds(string value,double min,double max){
        for(int i=0;i<10;i++)value=value.Replace("۰۱۲۳۴۵۶۷۸۹"[i],"0123456789"[i]);
        double result;
        if(!double.TryParse(value.Replace('٫','.'),NumberStyles.AllowDecimalPoint,CultureInfo.InvariantCulture,out result)
            ||!(result>=min&&result<=max))throw new Exception("شروع و مدت را بررسی کن. مدت مجاز ۱٫۵۲ تا ۱۵ ثانیه است.");
        return result;
    }
    object Story(){
        var list=new List<object>();
        int mode=Combo("Caption").SelectedIndex;
        foreach(var s in shots){
            var shot=new Dictionary<string,object>{{"source",list.Count},{"part","all"},{"text",mode==0?s.text:""},{"offset",Seconds(s.start,0,86400)}};
            if(s.length!="")shot["seconds"]=Seconds(s.length,1.52,15);
            list.Add(shot);
        }
        var story=new Dictionary<string,object>{{"title","روایت محلی"},{"aspect","portrait"},{"color","natural"},
            {"pace","normal"},{"motion",Get<CheckBox>("Fade").IsChecked==true?"fade":"cut"},
            {"captions",mode==0},{"speech",mode==1},{"captionPosition",new[]{"bottom","middle","top"}[Combo("Position").SelectedIndex]},{"shots",list}};
        int n=Combo("Look").SelectedIndex;
        if(n>0){
            string key=lookKeys[n-1];
            var p=(Dictionary<string,object>)looks[key];
            story["grade"]=new {look=key,exposure=p["exposure"],temperature=p.ContainsKey("temperature")?p["temperature"]:null,
                sharpen=p.ContainsKey("sharpen"),denoise=p.ContainsKey("denoise"),deflicker=false,assumeSDR=Get<CheckBox>("SDR").IsChecked==true};
        }
        return story;
    }
    void Worker(bool final){
        var worker=Path.Combine(resources,"worker.py");
        if(Hash(worker)!=WorkerIdentity.Value)throw new Exception("نسخهٔ پردازشگر تغییر کرده است.");
        var psi=new ProcessStartInfo(Path.Combine(runtime,@"win-venv\Scripts\python.exe"),
            "-X utf8 -u \""+worker+"\" "+Path.GetFileName(batch)+(final?" 1":"")){
            UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=runtime};
        psi.EnvironmentVariables["CUTORA_REEL_ROOT"]=runtime;
        psi.EnvironmentVariables["CUTORA_PROJECT_ID"]="native89";
        psi.EnvironmentVariables["CUTORA_PROJECT_ATTEMPTS"]="0";
        psi.EnvironmentVariables["HF_HUB_OFFLINE"]="1";
        psi.EnvironmentVariables["PATH"]=Path.Combine(resources,"ffmpeg")+";"+Environment.GetEnvironmentVariable("PATH");
        using(var p=Process.Start(psi)){
            p.WaitForExit();
            if(p.ExitCode!=0)throw new Exception("پردازشگر اجرا نشد.");
        }
        dynamic state=json.DeserializeObject(File.ReadAllText(Path.Combine(batch,"status.json")));
        var row=(Dictionary<string,object>)state["items"][0];
        if((string)row["state"]!=(final?"delivered":"preview-ready"))
            throw new Exception("پردازش کامل نشد. مدت نما، صدا و رنگ را بررسی کن. "+(row.ContainsKey("reason")?row["reason"]:""));
    }
    void Prepare(object story){
        string id=Guid.NewGuid().ToString();
        batch=Path.Combine(runtime,"batches",id);
        Directory.CreateDirectory(batch);
        var inputs=shots.Select(s=>{
            var f=new FileInfo(s.file);
            for(var parent=f.Directory;parent!=null;parent=parent.Parent)
                if((parent.Attributes&FileAttributes.ReparsePoint)!=0)
                    throw new Exception("مسیر پیوندی مجاز نیست.");
            if(!new[]{".mp4",".mov",".m4v",".mkv"}.Contains(f.Extension.ToLowerInvariant()) ||
                f.FullName.StartsWith(@"\\")||(f.Attributes&FileAttributes.ReparsePoint)!=0)
                throw new Exception("فقط ویدیوی محلی انتخاب کن.");
            return new {file=f.FullName,name=f.Name,bytes=f.Length,sha256=Hash(f.FullName)};
        }).ToArray();
        var manifest=Path.Combine(batch,"input.json");
        File.WriteAllText(manifest,json.Serialize(new {schema=1,id,project=new{id="native89",cap=0},inputs,stories=new[]{story},captionStyle="default"}));
        File.WriteAllText(Path.Combine(batch,"status.json"),json.Serialize(new {id,items=new[]{new{name="روایت محلی",engine="local-story",state="queued",modelRequests=0}}}));
        manifestHash=Hash(manifest);
        Worker(false);
        previewHash=Hash(Preview);
        planHash=Hash(Path.Combine(batch,"project-01.json"));
    }
    void Deliver(){
        if(Hash(Preview)!=previewHash||Hash(Path.Combine(batch,"input.json"))!=manifestHash||Hash(Path.Combine(batch,"project-01.json"))!=planHash)
            throw new Exception("نسخه تغییر کرده است. پیش‌نمایش را دوباره بساز.");
        Worker(true);
        output=Path.Combine(batch,"deliverable-01");
    }
    async void Run(bool final){
        if(busy||final&&batch==null)return;
        if(shots.Count==0){Say("اول یک ویدیو انتخاب کن.");return;}
        if(final&&MessageBox.Show(window,"همین پیش‌نمایش به فایل نهایی تبدیل شود؟","Cutora",MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No)!=MessageBoxResult.Yes)return;
        busy=true;Get<DockPanel>("Editor").IsEnabled=false;
        try{
            if(!final)Reset();
            Say("در حال پردازش روی این رایانه…");
            if(final){
                await Task.Run((Action)Deliver);Btn("Export").IsEnabled=false;
                Say("خروجی ذخیره شد. پوشهٔ خروجی را باز کن.");
            }else{
                object story=Story();
                await Task.Run(()=>Prepare(story));
                video.Source=new Uri(Preview);video.Play();playing=true;
                Say("پیش‌نمایش را بازبینی کن. سپس خروجی را تأیید کن.");
            }
        }catch(Exception e){Reset();Say(e.Message);}
        finally{busy=false;Get<DockPanel>("Editor").IsEnabled=true;}
    }
    void Init(){
        runtime=Path.Combine(root,@"demo-local\Cutora-ReelFactory");
        resources=Path.Combine(root,@"expanded\lib\net45\resources");
        var asm=typeof(Review).Assembly;
        using(var stream=asm.GetManifestResourceStream("Review.xaml"))window=(Window)XamlReader.Load(stream);
        using(var reader=new StreamReader(asm.GetManifestResourceStream("looks.json")))
            looks=json.Deserialize<Dictionary<string,object>>(reader.ReadToEnd());
        lookKeys=looks.Keys.ToArray();
        Combo("Look").Items.Add("بدون اصلاح");
        foreach(var key in lookKeys)Combo("Look").Items.Add(((Dictionary<string,object>)looks[key])["fa"]);
        Combo("Look").SelectedIndex=0;
        files=Get<ListBox>("Files");files.ItemsSource=shots;
        video=Get<MediaElement>("Video");seek=Get<Slider>("Seek");
        files.SelectionChanged+=(s,e)=>Select();
        foreach(var key in new[]{"Offset","Length","Label"})Box(key).TextChanged+=(s,e)=>{
            var shot=files.SelectedItem as Shot;
            if(loading||shot==null)return;
            shot.start=Box("Offset").Text;shot.length=Box("Length").Text;shot.text=Box("Label").Text;Reset();
        };
        foreach(var key in new[]{"Caption","Position","Look"})Combo(key).SelectionChanged+=(s,e)=>Reset();
        foreach(var key in new[]{"SDR","Fade"})Get<CheckBox>(key).Click+=(s,e)=>Reset();
        Btn("Pick").Click+=(s,e)=>{
            var d=new OpenFileDialog{Multiselect=true,Filter="Video|*.mp4;*.mov;*.m4v;*.mkv"};
            if(d.ShowDialog(window)==true)Add(d.FileNames);
        };
        Btn("Demo").Click+=(s,e)=>{
            if(shots.Count>0){Say("برای نمونه، ابتدا فهرست را خالی کن.");return;}
            Add(Enumerable.Range(0,4).Select(i=>Path.Combine(root,"clips",i+".mp4")).ToArray());
            files.SelectedIndex=0;Box("Label").Text="کاشی Atlas 60 — نصب";
        };
        Btn("Up").Click+=(s,e)=>Move(-1);Btn("Down").Click+=(s,e)=>Move(1);Btn("Remove").Click+=(s,e)=>Move(0);
        Btn("Render").Click+=(s,e)=>Run(false);Btn("Export").Click+=(s,e)=>Run(true);
        Btn("Folder").Click+=(s,e)=>{if(output!=null)Process.Start(output);else Say("هنوز خروجی نهایی نداری.");};
        Btn("External").Click+=(s,e)=>{
            if(playing){video.Pause();playing=false;}
            if(busy||batch==null)return;
            try{Process.Start(Preview);Btn("Export").IsEnabled=true;}catch{Say("پخش‌کنندهٔ ویندوز در دسترس نیست.");}
        };
        Btn("Play").Click+=(s,e)=>{if(batch==null||busy)return;if(playing)video.Pause();else video.Play();playing=!playing;};
        video.MediaOpened+=(s,e)=>{
            if(batch==null||video.Source==null||video.Source.LocalPath!=Preview)return;
            Get<TextBlock>("Hint").Visibility=Visibility.Hidden;
            if(video.NaturalDuration.HasTimeSpan)seek.Maximum=video.NaturalDuration.TimeSpan.TotalSeconds;
            Btn("Export").IsEnabled=true;
        };
        video.MediaFailed+=(s,e)=>Say("پخش داخلی در دسترس نیست. از پخش با ویندوز استفاده کن.");
        video.MediaEnded+=(s,e)=>{video.Stop();playing=false;};
        seek.ValueChanged+=(s,e)=>{if(!ticking&&batch!=null)video.Position=TimeSpan.FromSeconds(seek.Value);};
        var timer=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(250)};
        timer.Tick+=(s,e)=>{if(!seek.IsMouseCaptureWithin&&playing){ticking=true;seek.Value=video.Position.TotalSeconds;ticking=false;}};
        timer.Start();Select();
        window.Closing+=(s,e)=>{if(busy)e.Cancel=true;else{timer.Stop();video.Close();}};
    }
    [STAThread] static int Main(string[] args){
        var app=new Review();
        try{
            app.Init();
            if(args.Length==1&&args[0]=="--smoke")return app.Smoke();
            app.window.ShowDialog();return 0;
        }catch(Exception e){
            File.WriteAllText(Path.Combine(app.root,"native-error.log"),e.ToString());return 1;
        }
    }
    int Smoke(){
        window.ShowActivated=false;window.ShowInTaskbar=false;window.Opacity=0;window.Show();
        Btn("Demo").RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Combo("Look").SelectedIndex=1;Get<CheckBox>("SDR").IsChecked=true;
        window.UpdateLayout();
        var img=new RenderTargetBitmap(1060,790,96,96,System.Windows.Media.PixelFormats.Pbgra32);
        img.Render((System.Windows.Media.Visual)window.Content);
        var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(img));
        using(var stream=File.Create(Path.Combine(root,"native-ui.png")))png.Save(stream);
        Prepare(Story());
        string playback="timeout";
        var loop=new DispatcherFrame();
        var timeout=new DispatcherTimer{Interval=TimeSpan.FromSeconds(8)};
        timeout.Tick+=(s,e)=>loop.Continue=false;
        video.MediaFailed+=(s,e)=>{playback=e.ErrorException.Message;loop.Continue=false;};
        video.MediaOpened+=(s,e)=>{
            video.Pause();seek.Value=1.5;
            playback=video.NaturalVideoWidth+"x"+video.NaturalVideoHeight+" seek="+video.Position.TotalSeconds+" ready="+Btn("Export").IsEnabled;
            loop.Continue=false;
        };
        video.Volume=0;video.Source=new Uri(Preview);video.Play();
        timeout.Start();Dispatcher.PushFrame(loop);timeout.Stop();
        File.WriteAllText(Path.Combine(root,"smoke.txt"),Preview+Environment.NewLine+playback);
        if(!Btn("Export").IsEnabled||Math.Abs(video.Position.TotalSeconds-1.5)>.15)
            throw new Exception("Playback/seek failed: "+playback);
#if SYNTHETIC_TEST
        // Only compiled in the separate local test executable.
        Deliver();
        File.AppendAllText(Path.Combine(root,"smoke.txt"),Environment.NewLine+output);
#endif
        Reset();if(batch!=null||Btn("Export").IsEnabled)throw new Exception("Approval stale");
        window.Close();return 0;
    }
}
