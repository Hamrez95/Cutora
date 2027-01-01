local base=assert(debug.getinfo(1,"S").source:match("^@(.*[/\\])"),"Run Build.lua from its folder")
local r=resolve or Resolve()
local pm=r:GetProjectManager()
local log=assert(io.open(base.."Resolve.log","a"))
local function note(s) print(s);log:write(s.."\n");log:flush() end
local projectName="Cutora - @ID@"
local function run()
  local prior=pm:GetCurrentProject()
  note(r:GetVersionString())
  assert(not prior or not prior:IsRenderingInProgress(),"Wait for rendering to finish")
  assert(not prior or pm:SaveProject(),"Save your project first")
  for _,name in ipairs({"Project.drp","Resolve.mp4"}) do
    local file = io.open(base..name,"rb")
    if file then file:close(); error("Already rendered") end
  end
  local p=assert(pm:CreateProject(projectName))
  for k,v in pairs({timelineFrameRate="25",timelineResolutionWidth="@WIDTH@",timelineResolutionHeight="@HEIGHT@"}) do
    if p:GetSetting(k)~=v then assert(p:SetSetting(k,v),k) end
  end
  local pool=p:GetMediaPool()
  local sources=@SHOTS@
  local items=pool:ImportMedia({base.."Shot00.mov"})
  assert(items and items[1],"Hook")
  local tl=assert(pool:CreateEmptyTimeline("Cutora - Amber"))
  p:SetCurrentTimeline(tl)
  for i=1,3 do assert(tl:AddTrack("video")) end
  for i,n in ipairs({"Picture","Background","Cutouts","Persian titles"}) do tl:SetTrackName("video",i,n) end
  local start=tl:GetStartFrame()
  local function insert(name,frame,duration,track)
    local src=name=="Shot00" and items[1] or assert(pool:ImportMedia({base..name..".mov"})[1],name)
    local clips=pool:AppendToTimeline({{mediaPoolItem=src,startFrame=0,endFrame=duration,recordFrame=start+frame,trackIndex=track,mediaType=track>1 and 1 or nil}})
    local clip=assert(clips[1],name)
    assert(clip:GetDuration()==duration and clip:GetStart()==start+frame,name.." duration "..clip:GetDuration())
    return clip
  end
  local at=0
  for i,shot in ipairs(sources) do
    local clip=insert(shot[1],at,shot[2],1)
    local comp=assert(clip:AddFusionComp())
    local input,output=comp:FindTool("MediaIn1"),comp:FindTool("MediaOut1")
    local grade=assert(comp:AddTool("ColorCorrector"))
    grade.Input=input.Output
    grade:SetInput("MasterRGBGain",1.0)
    grade:SetInput("MasterSaturation",1.0)
    output.Input=grade.Output
    if "@MOTION@"=="push" then
      local move=comp:AddTool("Transform")
      move.Input=grade.Output
      local a=comp:GetAttrs().COMPN_RenderStart or 0
      move.Size=comp:BezierSpline()
      move.Size[a]=1
      move.Size[a+shot[2]-1]=1.07
      output.Input=move.Output
    end
    at=at+shot[2]
    note(shot[1].." "..at)
  end
  assert(tl:GetEndFrame()-start==at)
  assert(pm:SaveProject())
  local clicks=@CLICKS@
  if #clicks>0 then
    assert(tl:AddTrack("audio","mono"))
    tl:SetTrackName("audio",2,"Cutora - Tap")
    local sound=assert(pool:ImportMedia({base.."Tap.wav"})[1],"Tap")
    for _,frame in ipairs(clicks) do
      local clip=assert(pool:AppendToTimeline({{mediaPoolItem=sound,startFrame=0,endFrame=5,
        recordFrame=start+frame,trackIndex=2,mediaType=2}})[1],"Tap")
      assert(clip:GetStart()==start+frame and clip:GetDuration()==5,"Tap timing")
    end
    assert(#tl:GetItemsInTrack("audio",2)==#clicks,"Tap count")
    note("A2 "..#clicks)
  end
  local layers=@LAYERS@
  for i,v in ipairs(layers) do
    local name,first,duration,y,track=v[1],v[2],v[3],v[4],v[5]
    local clip=insert(name,first,duration,track)
    local comp=assert(clip:AddFusionComp())
    local input,output=comp:FindTool("MediaIn1"),comp:FindTool("MediaOut1")
    local tf=assert(comp:AddTool("Transform"))
    tf.Input=input.Output
    tf.Center={.5,1-y}
    local a=comp:GetAttrs().COMPN_RenderStart or 0
    local lastFrame=a+duration-1
    local merged=comp:AddTool("Merge")
    local clear=comp:AddTool("Background")
    clear.TopLeftAlpha=0
    merged.Background=clear.Output
    merged.Foreground=tf.Output
    output.Input=merged.Output
    merged.Blend=comp:BezierSpline()
    if duration>=10 then
    merged.Blend[a]=0
    merged.Blend[a+3]=1
    merged.Blend[lastFrame-3]=1
    merged.Blend[lastFrame]=0
    end
    if duration>=15 then
      tf.Size=comp:BezierSpline()
      tf.Size[a]=track==3 and .54 or .86
      tf.Size[a+6]=1.035
      tf.Size[a+10]=1
      tf.Size[lastFrame-4]=1
      tf.Size[lastFrame]=.96
      if track==3 and duration>=34 then
        if duration>110 then
          tf.Size[a+61]=1.03
          tf.Size[a+72]=1.16
          tf.Size[a+98]=1.02
        end
        tf.Angle=comp:BezierSpline()
        tf.Angle[a]=-12
        tf.Angle[a+10]=3
        tf.Angle[a+27]=0
        tf.Angle[lastFrame-5]=0
        tf.Angle[lastFrame]=5
      end
    end
    note("Fusion: "..name)
  end
  assert(tl:GetEndFrame()-start==at)
  for i=1,4 do note("V"..i.." "..#tl:GetItemsInTrack("video",i)) end
  assert(pm:SaveProject())
  assert(pm:ExportProject(projectName,base.."Project.drp",true),"Export project")
  note("DRP saved")
  r:OpenPage("deliver")
  local codecs=p:GetRenderCodecs("mp4")
  local codec
  for k,v in pairs(codecs or {}) do if k:lower():find("264") then codec=v;break end end
  assert(codec and p:SetCurrentRenderFormatAndCodec("mp4",codec),"H264 unavailable")
  assert(p:SetRenderSettings({SelectAllFrames=true,TargetDir=base,CustomName="Resolve",ExportVideo=true,ExportAudio=true,FormatWidth=@WIDTH@,FormatHeight=@HEIGHT@,FrameRate=25,Quality=24000}))
  local job=assert(p:AddRenderJob())
  note("Rendering "..job)
  assert(p:StartRendering({job}))
end
local ok,err=pcall(run)
if not ok then note("ERROR "..tostring(err)) end
log:close()
