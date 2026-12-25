require 'digest/sha2'

module Jekyll
  module CacheBust
    def bust_file_cache(path)
      site = @context.registers[:site]
      source = site.in_source_dir(path.sub(%r{^.*?assets/}, 'assets/'))
      "#{path}?v=#{Digest::SHA256.file(source).hexdigest[0, 16]}"
    end

    # Include Sass partials and the Liquid entry point. Production uses a
    # per-release key so build-tool and configuration changes count as well.
    def bust_css_cache(path)
      site = @context.registers[:site]
      key = ENV['GITHUB_SHA'] || begin
        digest = Digest::SHA256.new
        files = Dir[site.in_source_dir('_sass', '**', '*.scss')].sort
        files.concat(%w[assets/css/main.scss _config.yml Gemfile.lock].map { |file| site.in_source_dir(file) })
        files.each { |file| digest.update(File.binread(file)) }
        digest.hexdigest
      end
      "#{path}?v=#{key[0, 16]}"
    end
  end
end

Liquid::Template.register_filter(Jekyll::CacheBust)
