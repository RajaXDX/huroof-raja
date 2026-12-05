# add-watch-target.rb — يضيف تطبيق الساعة «HuroofWatch» إلى مشروع Xcode.
#
# صاحب المشروع على ويندوز ولا Xcode عنده، فهذا السكربت يعمل على جهاز الماك
# في سير البناء (ios.yml) قبل الأرشفة. آمن للتكرار: إن وُجد الهدف لا يفعل
# شيئاً. يستعمل مكتبة xcodeproj التي تأتي مع CocoaPods.
#
# الساعة تطبيق SwiftUI بهدف واحد (watchOS 10+) يُضمَّن داخل تطبيق الآيفون
# في مجلد Watch — فينزل معه من المتجر ويظهر على ساعة من ثبّته.

require 'xcodeproj'

PROJECT = File.expand_path('../ios/App/App.xcodeproj', __dir__)
NAME = 'HuroofWatch'
BUNDLE = 'com.rajaxdx.huroof.watchkitapp'
TEAM = 'LW7F5B2CJ4'
PROFILE = 'Huroof Watch App Store'

project = Xcodeproj::Project.open(PROJECT)

if project.targets.any? { |t| t.name == NAME }
  puts "#{NAME} موجود — لا تغيير"
  exit 0
end

app = project.targets.find { |t| t.name == 'App' } or abort('لا هدف App في المشروع')
marketing = app.build_configurations.first.build_settings['MARKETING_VERSION'] || '1.0'

watch = project.new_target(:application, NAME, :watchos, '10.0', nil, :swift)

# ملفات الكود والأصول: مجلد ios/App/HuroofWatch
group = project.main_group.new_group(NAME, NAME)
%w[HuroofWatchApp.swift ContentView.swift WatchGame.swift QuestionBank.swift].each do |f|
  watch.source_build_phase.add_file_reference(group.new_reference(f))
end
watch.resources_build_phase.add_file_reference(group.new_reference('Assets.xcassets'))

# بنك الأسئلة نفسه من data/ — مصدر واحد، لا نسخة تتأخر عن الأصل
bank = group.new_reference('../../data/questions.json')
bank.source_tree = 'SOURCE_ROOT'
bank.path = '../../data/questions.json'
watch.resources_build_phase.add_file_reference(bank)

watch.build_configurations.each do |c|
  s = c.build_settings
  s['PRODUCT_BUNDLE_IDENTIFIER'] = BUNDLE
  s['PRODUCT_NAME'] = '$(TARGET_NAME)'
  s['SDKROOT'] = 'watchos'
  s['WATCHOS_DEPLOYMENT_TARGET'] = '10.0'
  s['TARGETED_DEVICE_FAMILY'] = '4'
  s['SWIFT_VERSION'] = '5.0'
  s['GENERATE_INFOPLIST_FILE'] = 'YES'
  s['INFOPLIST_KEY_CFBundleDisplayName'] = 'صراع الحروف'
  s['INFOPLIST_KEY_WKCompanionAppBundleIdentifier'] = 'com.rajaxdx.huroof'
  s['INFOPLIST_KEY_WKRunsIndependentlyOfCompanionApp'] = 'NO'
  s['INFOPLIST_KEY_UISupportedInterfaceOrientations'] = 'UIInterfaceOrientationPortrait UIInterfaceOrientationPortraitUpsideDown'
  s['ASSETCATALOG_COMPILER_APPICON_NAME'] = 'AppIcon'
  s['SKIP_INSTALL'] = 'YES'
  s['MARKETING_VERSION'] = marketing          # يجب أن يطابق تطبيق الآيفون
  s['CURRENT_PROJECT_VERSION'] = '1'          # سير البناء يمرّر رقم التشغيل للهدفين
  s['DEVELOPMENT_TEAM'] = TEAM
  s['ENABLE_PREVIEWS'] = 'YES'
  if c.name == 'Release'
    s['CODE_SIGN_STYLE'] = 'Manual'
    s['CODE_SIGN_IDENTITY'] = 'Apple Distribution'
    s['PROVISIONING_PROFILE_SPECIFIER'] = PROFILE
  else
    s['CODE_SIGN_STYLE'] = 'Automatic'
  end
end

# تضمين الساعة داخل تطبيق الآيفون: Watch/HuroofWatch.app
embed = app.new_copy_files_build_phase('Embed Watch Content')
embed.dst_subfolder_spec = '16'                  # Products Directory
embed.dst_path = '$(CONTENTS_FOLDER_PATH)/Watch'
f = embed.add_file_reference(watch.product_reference, true)
f.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
app.add_dependency(watch)

project.save
puts "أُضيف #{NAME} (#{BUNDLE}) بإصدار #{marketing}"
