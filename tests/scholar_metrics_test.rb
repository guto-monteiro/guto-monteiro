# frozen_string_literal: true

require 'jekyll'
require 'minitest/autorun'
require 'tempfile'
require_relative '../_plugins/scholar_metrics'

class ScholarMetricsTest < Minitest::Test
  PROFILE = 'test-profile'
  PAPERS = [
    { 'doi' => 'paper-a', 'title' => 'Paper A', 'google_scholar_id' => 'saved-id' },
    { 'doi' => 'paper-b', 'title' => 'Soils and CO₂' },
    { 'doi' => 'paper-c', 'title' => 'Duplicate' }
  ].freeze
  SAVED = {
    'profile' => PROFILE,
    'records' => { 'paper-a' => { 'id' => 'saved-id', 'count' => 7, 'as_of' => '2025-03-01' } }
  }.freeze

  def refresh(html, previous = SAVED)
    env = ENV.to_h
    ENV.update('JEKYLL_ENV' => 'production', 'GITHUB_ACTIONS' => 'true',
               'GITHUB_REF' => 'refs/heads/main', 'GITHUB_EVENT_NAME' => 'schedule')
    ENV.delete('GITHUB_STEP_SUMMARY')
    plugin = Jekyll::ScholarMetrics.new
    calls = []
    plugin.define_singleton_method(:request) { |host, path| calls << [host, path]; html }
    data = { 'socials' => { 'scholar_userid' => PROFILE } }
    config = { 'enable_publication_badges' => { 'google_scholar' => true } }
    docs = PAPERS.map { |paper| Struct.new(:data).new(paper) }
    site = Struct.new(:config, :data, :collections).new(config, data, { 'papers' => Struct.new(:docs).new(docs) })
    Tempfile.create('snapshot') do |file|
      file.write(JSON.generate(previous))
      file.flush
      ENV['SCHOLAR_SNAPSHOT'] = file.path
      plugin.generate(site)
    end
    assert_equal [['scholar.google.com', "/citations?user=#{PROFILE}&hl=en&pagesize=100"]], calls
    data.fetch('scholar_metrics')
  ensure
    ENV.replace(env)
  end

  def row(id, title, count)
    %(<tr class="gsc_a_tr"><td><a class="gsc_a_at" href="/citations?citation_for_view=#{PROFILE}%3A#{id}">#{title}</a></td><td class="gsc_a_ac">#{count}</td></tr>)
  end

  def test_outage_and_missing_data_keep_last_observation
    assert_equal SAVED, refresh(nil)
    assert_equal SAVED, refresh('<html>Unavailable</html>')
    assert_raises(Jekyll::Errors::FatalException) { refresh(nil, SAVED.merge('profile' => 'wrong-id')) }
  end

  def test_partial_profile_and_author_statistics
    html = <<~HTML
      <div id="gsc_prf_in">Test author</div>
      <table><tbody id="gsc_a_b">
        <tr class="gsc_a_tr"><td><a class="gsc_a_at" href="bad uri">Malformed</a></td></tr>
        #{row('other-id', 'Paper A', '999')}
        #{row('saved-id', 'Revised title', '')}
        #{row('direct-id', 'Soils and CO2', '0')}
        #{row('duplicate1', 'Duplicate', '5')}
        #{row('duplicate2', 'Duplicate', '6')}
      </tbody></table>
      <table id="gsc_rsb_st">
        <tr><th>All</th></tr>
        <tr><td class="gsc_rsb_std">1,234</td><td class="gsc_rsb_std">100</td></tr>
        <tr><td class="gsc_rsb_std">12</td></tr>
        <tr><td class="gsc_rsb_std">10</td></tr>
      </table>
    HTML
    result = refresh(html)
    assert_equal SAVED['records']['paper-a'], result['records']['paper-a']
    assert_equal 0, result.dig('records', 'paper-b', 'count')
    refute result['records'].key?('paper-c')
    assert_equal [1234, 12, 10], result['summary'].values_at('citations', 'h_index', 'i10_index')
    assert_equal result, refresh(nil, result)
    updated = refresh(html.sub(row('saved-id', 'Revised title', ''), row('saved-id', 'Revised title', '9')), result)
    assert_equal 9, updated.dig('records', 'paper-a', 'count')
  end
end
